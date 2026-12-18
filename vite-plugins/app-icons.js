import fs from 'node:fs/promises'
import path from 'node:path'
import crypto from 'node:crypto'

/**
 * 编译期应用图标解析插件
 * ─────────────────────────────────────────────────────────────
 * 每次构建（包括 GitHub Actions）按以下顺序解析 apps.json 中每个站点的图标：
 *
 *   1. Web App Manifest 中 purpose 包含 maskable 的图标
 *   2. <link rel="apple-touch-icon">（平台会对其做遮罩裁切，按 maskable 处理）
 *   3. Web App Manifest 中的普通图标
 *   4. <link rel="icon">
 *   5. 站点根路径的 /favicon.ico
 *
 * 找到的第一个可下载图片会成为应用图标；全部失败时不中断构建，
 * 由前端降级为 apps.json 中的 emoji 或名称首字。
 *
 * 同时检查页面响应头中的 X-Frame-Options 与 CSP frame-ancestors，
 * 为每个应用输出 embeddable 标记，供伪桌面决定使用 iframe 还是直接跳转。
 *
 * 小图以内联 data URI 进入打包产物，大图写入带内容哈希的缓存文件后再由
 * Vite 输出为带哈希的静态资源，因此部署产物不依赖任何本地预生成步骤。
 */

const VIRTUAL_ID = 'virtual:app-icons'
const RESOLVED_ID = '\0' + VIRTUAL_ID

const CACHE_DIR = path.resolve('node_modules/.cache/app-icons')

const EXT_MIME = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.gif': 'image/gif'
}

/** 只有极小图标才内联进 JS，避免图标把首屏脚本撑大。 */
const MAX_INLINE_BYTES = 2 * 1024
const FETCH_TIMEOUT = 12000
const FALLBACK_TIMEOUT = 5000
const MAX_CANDIDATES = 6
const CONCURRENCY = 8

function hash(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex').slice(0, 12)
}

async function fetchWithTimeout(url, opts = {}, timeout = FETCH_TIMEOUT, mode = 'buffer') {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeout)
  try {
    const res = await fetch(url, {
      ...opts,
      signal: ctrl.signal,
      redirect: 'follow',
      headers: {
        'user-agent': 'Mozilla/5.0 (compatible; LollipopHomeBot/1.0)',
        ...(opts.headers || {})
      }
    })
    if (!res.ok) return { res, body: null }
    if (mode === 'text') return { res, body: await res.text() }
    if (mode === 'json') return { res, body: await res.json() }
    return { res, body: Buffer.from(await res.arrayBuffer()) }
  } finally {
    clearTimeout(timer)
  }
}

function parseLinkTags(html) {
  return [...html.matchAll(/<link\b[^>]*>/gi)]
    .map((match) => {
      const tag = match[0]
      const attr = (name) => {
        const found = tag.match(
          new RegExp(
            `\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`,
            'i'
          )
        )
        return found ? (found[1] ?? found[2] ?? found[3]) : undefined
      }

      return {
        rel: (attr('rel') || '').toLowerCase().split(/\s+/).filter(Boolean),
        href: attr('href'),
        type: attr('type') || '',
        sizes: attr('sizes') || ''
      }
    })
    .filter((link) => link.href)
}

function sizeScore(sizes = '') {
  let best = 0
  for (const token of String(sizes).toLowerCase().split(/\s+/).filter(Boolean)) {
    if (token === 'any') return 4096 * 4096
    const match = token.match(/^(\d+)x(\d+)$/)
    if (match) best = Math.max(best, Number(match[1]) * Number(match[2]))
  }
  return best
}

function resolveHref(href, baseUrl) {
  if (!href) return null
  if (href.startsWith('data:')) return href
  try {
    return new URL(href, baseUrl).href
  } catch {
    return null
  }
}

/**
 * 推导应用入口所在的目录 URL。
 *
 * 例如 `https://looly.top/WhatToEat` 与 `.../WhatToEat/index.html`
 * 都应得到 `https://looly.top/WhatToEat/`，避免相对图标误取主站根目录资源。
 */
function baseUrlFor(pageUrl) {
  try {
    const url = new URL(pageUrl)
    if (!url.pathname.endsWith('/')) {
      const lastSegment = url.pathname.split('/').pop() || ''
      url.pathname = lastSegment.includes('.')
        ? url.pathname.slice(0, url.pathname.lastIndexOf('/') + 1)
        : `${url.pathname}/`
    }
    url.search = ''
    url.hash = ''
    return url.href
  } catch {
    return pageUrl
  }
}

async function fetchManifest(links, pageUrl, log) {
  const manifestLink = links.find((link) => link.rel.includes('manifest'))
  const manifestUrl = resolveHref(manifestLink?.href, pageUrl)
  if (!manifestUrl) return null

  try {
    const { res, body } = await fetchWithTimeout(
      manifestUrl,
      {},
      FETCH_TIMEOUT,
      'json'
    )
    if (!res.ok) {
      log(`   · manifest 不可用 (HTTP ${res.status})`)
      return null
    }
    return {
      url: res.url || manifestUrl,
      data: body
    }
  } catch (err) {
    log(`   · manifest 解析失败 (${err.message})`)
    return null
  }
}

function manifestCandidates(manifestInfo) {
  const icons = Array.isArray(manifestInfo?.data?.icons) ? manifestInfo.data.icons : []

  return icons
    .filter((icon) => icon && typeof icon.src === 'string' && icon.src)
    .map((icon) => {
      const href = resolveHref(icon.src, manifestInfo.url)
      if (!href) return null

      const purposes = String(icon.purpose || 'any')
        .toLowerCase()
        .split(/\s+/)
        .filter(Boolean)

      return {
        href,
        declaredType: icon.type || '',
        maskable: purposes.includes('maskable'),
        score: sizeScore(icon.sizes),
        label: purposes.includes('maskable') ? 'manifest maskable' : 'manifest icon'
      }
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score)
}

/**
 * 汇总图标候选，并按照“maskable > apple-touch-icon > 普通图标 > favicon”排序。
 */
function buildCandidates(links, pageUrl, manifestInfo) {
  const candidates = []

  const fromManifest = manifestCandidates(manifestInfo)
  for (const icon of fromManifest) {
    if (icon.maskable) candidates.push(icon)
  }

  const appleIcons = links
    .filter(
      (link) =>
        link.rel.includes('apple-touch-icon') ||
        link.rel.includes('apple-touch-icon-precomposed')
    )
    .map((link) => ({
      href: resolveHref(link.href, pageUrl),
      declaredType: link.type,
      maskable: true,
      score: sizeScore(link.sizes),
      label: 'apple-touch-icon'
    }))
    .filter((icon) => icon.href)
    .sort((a, b) => b.score - a.score)
  candidates.push(...appleIcons)

  for (const icon of fromManifest) {
    if (!icon.maskable) candidates.push(icon)
  }

  const favicons = links
    .filter((link) => link.rel.includes('icon'))
    .map((link) => ({
      href: resolveHref(link.href, pageUrl),
      declaredType: link.type,
      maskable: false,
      score: sizeScore(link.sizes),
      inline: link.href.startsWith('data:'),
      label: link.href.startsWith('data:') ? 'inline favicon' : 'favicon'
    }))
    .filter((icon) => icon.href)
    .sort((a, b) => Number(a.inline) - Number(b.inline) || b.score - a.score)
  candidates.push(...favicons)

  const fallback = resolveHref('favicon.ico', pageUrl)
  if (fallback) {
    candidates.push({
      href: fallback,
      declaredType: 'image/x-icon',
      maskable: false,
      score: 0,
      label: 'favicon.ico'
    })
  }

  const seen = new Set()
  return candidates.filter((candidate) => {
    if (seen.has(candidate.href)) return false
    seen.add(candidate.href)
    return true
  })
}

/**
 * 下载图标并转成虚拟模块可消费的形式。
 *
 * @returns {Promise<{ kind: 'dataUri' | 'file', value: string, maskable: boolean } | null>}
 */
async function materialize(candidate, log, options = {}) {
  const { timeout = FETCH_TIMEOUT, silent = false } = options
  const { href, declaredType, maskable } = candidate

  const warn = (message) => {
    if (!silent) log(message)
  }

  if (href.startsWith('data:')) {
    return { kind: 'dataUri', value: href, maskable }
  }

  let response
  try {
    response = await fetchWithTimeout(href, {}, timeout, 'buffer')
  } catch (err) {
    warn(`   ✗ 下载失败 ${href} (${err.name})`)
    return null
  }

  const { res, body: buf } = response
  if (!res.ok) {
    warn(`   ✗ 下载失败 ${href} (HTTP ${res.status})`)
    return null
  }
  if (!buf.length) {
    warn(`   ✗ 空文件 ${href}`)
    return null
  }

  const contentType = (res.headers.get('content-type') || declaredType || '')
    .split(';')[0]
    .trim()
  const ext =
    Object.keys(EXT_MIME).find((suffix) =>
      href.toLowerCase().split('?')[0].endsWith(suffix)
    ) || '.png'
  const mime = contentType.startsWith('image/') ? contentType : EXT_MIME[ext]

  if (!mime || !mime.startsWith('image/')) {
    warn(`   ✗ 不是图片 ${href} (${contentType || 'unknown'})`)
    return null
  }

  if (buf.length <= MAX_INLINE_BYTES) {
    return {
      kind: 'dataUri',
      value: `data:${mime};base64,${buf.toString('base64')}`,
      maskable
    }
  }

  const name = `${hash(buf)}${ext}`
  const file = path.join(CACHE_DIR, name)
  try {
    await fs.access(file)
  } catch {
    await fs.mkdir(CACHE_DIR, { recursive: true })
    await fs.writeFile(file, buf)
  }
  log(`   ↓ 落盘 ${name} (${(buf.length / 1024).toFixed(1)} KB)`)
  return { kind: 'file', value: file, maskable }
}

/**
 * 页面 HTML 不可达时，直接探测最常见的根路径图标。
 *
 * 三个候选并行探测并设置较短超时，避免单个站点拖慢整次 CI 构建。
 */
async function resolveDirectIcons(app, log) {
  const baseUrl = baseUrlFor(app.url)
  const probes = [
    {
      path: 'apple-touch-icon.png',
      declaredType: 'image/png',
      maskable: true,
      label: 'apple-touch-icon'
    },
    {
      path: 'favicon.svg',
      declaredType: 'image/svg+xml',
      maskable: false,
      label: 'favicon.svg'
    },
    {
      path: 'favicon.ico',
      declaredType: 'image/x-icon',
      maskable: false,
      label: 'favicon.ico'
    }
  ]

  const results = await Promise.all(
    probes.map(async (probe) => {
      const href = resolveHref(probe.path, baseUrl)
      if (!href) return null
      const candidate = { ...probe, href }
      const icon = await materialize(candidate, log, {
        timeout: FALLBACK_TIMEOUT,
        silent: true
      })
      return icon ? { icon, probe } : null
    })
  )

  const matched = results.find(Boolean)
  if (!matched) return null
  log(`   ✓ [${matched.probe.label}] ${resolveHref(matched.probe.path, baseUrl)}`)
  return matched.icon
}

async function runPool(items, worker, concurrency = CONCURRENCY) {
  let cursor = 0
  const size = Math.min(concurrency, items.length)

  async function pull() {
    while (cursor < items.length) {
      const item = items[cursor]
      cursor += 1
      await worker(item)
    }
  }

  await Promise.all(Array.from({ length: size }, pull))
}

/**
 * 根据响应头判断站点是否允许被 iframe 嵌入。
 *
 * X-Frame-Options 为 DENY，或 CSP frame-ancestors 明确拒绝时返回 false。
 * SAMEORIGIN / 'self' 视为可嵌入：门户与大部分应用同源，跨域场景由运行时兜底。
 */
function isEmbeddable(headers) {
  const xFrameOptions = (headers.get('x-frame-options') || '').toLowerCase()
  if (xFrameOptions.includes('deny')) return false

  const csp = headers.get('content-security-policy') || ''
  const match = csp.match(/frame-ancestors\s+([^;]+)/i)
  if (!match) return true

  const value = match[1].toLowerCase()
  if (value.includes("'none'")) return false
  if (value.includes('*') || value.includes("'self'")) return true
  return false
}

async function resolveAll(apps, log) {
  const out = {}
  const entries = Object.entries(apps).filter(([, value]) => value?.url)

  for (const [id] of entries) {
    out[id] = { kind: 'none', value: null, maskable: false, embeddable: true }
  }

  await runPool(entries, async ([id, app]) => {
    // 每个站点先缓冲自己的日志，结束时一次性输出，避免并发抓取导致日志串行错位。
    const lines = []
    const siteLog = (message) => lines.push(message)
    siteLog(` - ${id}`)

    try {
      const { res, body: html } = await fetchWithTimeout(
        app.url,
        {},
        FETCH_TIMEOUT,
        'text'
      )
      if (!res.ok) {
        siteLog(`   ✗ 页面不可达 (HTTP ${res.status})，尝试常见图标路径`)
        const fallback = await resolveDirectIcons(app, siteLog)
        if (fallback) out[id] = { ...fallback, embeddable: true }
        return
      }

      const embeddable = isEmbeddable(res.headers)
      out[id].embeddable = embeddable
      if (!embeddable) siteLog('   · 响应头禁止 iframe 嵌入，将直接跳转')

      const pageUrl = baseUrlFor(res.url || app.url)
      const links = parseLinkTags(html)
      const manifestInfo = await fetchManifest(links, pageUrl, siteLog)
      const candidates = buildCandidates(links, pageUrl, manifestInfo)

      if (!candidates.length) {
        const fallback = await resolveDirectIcons(app, siteLog)
        if (fallback) out[id] = { ...fallback, embeddable }
        else siteLog('   ✗ 页面未声明任何图标，降级 emoji')
        return
      }

      for (const candidate of candidates.slice(0, MAX_CANDIDATES)) {
        const icon = await materialize(candidate, siteLog)
        if (!icon) continue

        out[id] = { ...icon, embeddable }
        siteLog(`   ✓ [${candidate.label}] ${candidate.href.slice(0, 96)}`)
        return
      }

      siteLog('   ✗ 候选图标均不可用，降级 emoji')
    } catch (err) {
      siteLog(`   ✗ 页面解析异常 ${err.message}，尝试常见图标路径`)
      const fallback = await resolveDirectIcons(app, siteLog)
      if (fallback) out[id] = { ...fallback, embeddable: true }
    } finally {
      for (const line of lines) log(line)
    }
  })

  return out
}

/** 生成 virtual:app-icons 模块源码。 */
function generateCode(icons) {
  const imports = []
  const entries = []

  Object.entries(icons).forEach(([id, icon], index) => {
    const embeddable = icon.embeddable !== false
    if (icon.kind === 'none' || !icon.value) {
      entries.push(
        `  ${JSON.stringify(id)}: { src: null, embeddable: ${embeddable} }`
      )
      return
    }

    if (icon.kind === 'dataUri') {
      entries.push(
        `  ${JSON.stringify(id)}: { src: ${JSON.stringify(icon.value)}, embeddable: ${embeddable} }`
      )
      return
    }

    const variable = `__icon_${index}_${id.replace(/[^a-zA-Z0-9_$]/g, '_')}`
    imports.push(`import ${variable} from ${JSON.stringify(icon.value)}`)
    entries.push(
      `  ${JSON.stringify(id)}: { src: ${variable}, embeddable: ${embeddable} }`
    )
  })

  return `${imports.join('\n')}${imports.length ? '\n' : ''}
export default {
${entries.join(',\n')}
}
`
}

export function appIcons({ offline = false } = {}) {
  let cache = null

  return {
    name: 'lollipop:app-icons',

    async buildStart() {
      if (cache && !this._forceReload) return

      let apps
      try {
        const raw = await fs.readFile(path.resolve('apps.json'), 'utf8')
        apps = JSON.parse(raw)
      } catch {
        cache = {}
        return
      }

      if (offline) {
        cache = {}
        return
      }

      this.info?.('[app-icons] 解析站点图标中…')
      const log = (msg) => this.info?.(`[app-icons]${msg}`)
      cache = await resolveAll(apps, log)
      const iconCount = Object.values(cache).filter((item) => item.kind !== 'none').length
      const embeddableCount = Object.values(cache).filter((item) => item.embeddable !== false).length
      this.info?.(
        `[app-icons] 完成：图标 ${iconCount}/${Object.keys(apps).length}，可嵌入 ${embeddableCount}/${Object.keys(apps).length}`
      )
    },

    resolveId(id) {
      if (id === VIRTUAL_ID) return RESOLVED_ID
      return null
    },

    load(id) {
      if (id !== RESOLVED_ID) return null
      return generateCode(cache || {})
    }
  }
}
