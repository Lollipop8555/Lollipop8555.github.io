import fs from 'node:fs/promises'
import path from 'node:path'
import crypto from 'node:crypto'
import { formatUrlForInscription } from '../src/utils/url.js'

/**
 * 构建期 Google Fonts 下载插件
 * ─────────────────────────────────────────────────────────────
 * 每次构建读取 apps.json，收集所有应用名称与完整 URL 中出现的字符，
 * 向 Google Fonts 请求只包含这些字符的 Noto Serif SC 子集。
 *
 * 下载的 woff2 文件会保存到构建缓存目录，再通过 Vite 资源管线输出为同源
 * 哈希资源；Service Worker 会把这些字体一并预缓存，浏览器运行时不会向
 * Google Fonts 发起请求。下载失败时仅输出警告并回退系统衬线字体，不阻塞部署。
 */

const VIRTUAL_ID = 'virtual:google-fonts'
const RESOLVED_ID = '\0' + VIRTUAL_ID

const CACHE_DIR = path.resolve('node_modules/.cache/google-fonts')
const CSS_ENDPOINT = 'https://fonts.googleapis.com/css2'
const FAMILY_QUERY = 'Noto+Serif+SC:wght@600;800'
const DISPLAY_FAMILY = 'Lollipop Serif'
const USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 ' +
  '(KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'

const FETCH_TIMEOUT = 12000

function digest(value) {
  return crypto.createHash('sha256').update(value).digest('hex').slice(0, 12)
}

async function fetchBuffer(url, timeout = FETCH_TIMEOUT) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeout)
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'user-agent': USER_AGENT
      }
    })
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`)
    }
    return Buffer.from(await response.arrayBuffer())
  } finally {
    clearTimeout(timer)
  }
}

/**
 * 收集徽章文字所需的全部字符。
 *
 * 除应用名称和完整 URL 外，额外补齐 ASCII 可打印字符与省略号，
 * 避免未来新增 URL 时出现缺字。
 */
function collectGlyphs(apps) {
  const chars = new Set(['…'])

  for (let code = 33; code <= 126; code += 1) {
    chars.add(String.fromCharCode(code))
  }

  for (const app of Object.values(apps || {})) {
    if (!app || typeof app !== 'object') continue
    for (const char of String(app.name || '')) chars.add(char)
    for (const char of formatUrlForInscription(app.url)) chars.add(char)
  }

  return [...chars].sort().join('')
}

function parseFontFaces(css) {
  return [...css.matchAll(/@font-face\s*\{([^}]*)\}/g)]
    .map((match) => {
      const block = match[1]
      const weight = block.match(/font-weight:\s*([^;]+);/)?.[1]?.trim() || '400'
      const style = block.match(/font-style:\s*([^;]+);/)?.[1]?.trim() || 'normal'
      const unicodeRange =
        block.match(/unicode-range:\s*([^;]+);/)?.[1]?.trim() || ''
      const url =
        block
          .match(/url\((https:\/\/[^)]+)\)/)?.[1]
          ?.replace(/^['"]|['"]$/g, '') || ''

      return { weight, style, unicodeRange, url }
    })
    .filter((face) => face.url)
}

async function downloadFontFile(url) {
  const file = path.join(CACHE_DIR, `${digest(url)}.woff2`)
  try {
    const stat = await fs.stat(file)
    if (stat.size > 0) return file
  } catch {
    // 缓存不存在时继续下载
  }

  const buffer = await fetchBuffer(url)
  await fs.mkdir(CACHE_DIR, { recursive: true })
  await fs.writeFile(file, buffer)
  return file
}

function generateModuleCode(faces) {
  if (!faces.length) {
    return 'export default ""\n'
  }

  const imports = []
  const entries = []

  faces.forEach((face, index) => {
    const variable = `__font_${index}`
    imports.push(`import ${variable} from ${JSON.stringify(face.file)}`)
    entries.push(
      `  { style: ${JSON.stringify(face.style)}, weight: ${JSON.stringify(face.weight)}, unicodeRange: ${JSON.stringify(face.unicodeRange)}, src: ${variable} }`
    )
  })

  return `${imports.join('\n')}
const faces = [
${entries.join(',\n')}
]
let css = ''
for (const face of faces) {
  const range = face.unicodeRange ? 'unicode-range:' + face.unicodeRange + ';' : ''
  css += "@font-face{font-family:'${DISPLAY_FAMILY}';font-style:" + face.style + ";font-weight:" + face.weight + ";font-display:swap;src:url(" + face.src + ") format('woff2');" + range + "}\\n"
}
if (typeof document !== 'undefined') {
  const style = document.createElement('style')
  style.dataset.lollipopFonts = 'google'
  style.textContent = css
  document.head.appendChild(style)
}
export default css
`
}

export function googleFonts({ offline = false } = {}) {
  let faces = []

  return {
    name: 'lollipop:google-fonts',

    async buildStart() {
      if (offline) {
        faces = []
        return
      }

      let apps
      try {
        apps = JSON.parse(await fs.readFile(path.resolve('apps.json'), 'utf8'))
      } catch {
        faces = []
        return
      }

      const glyphs = collectGlyphs(apps)
      const cssUrl =
        `${CSS_ENDPOINT}?family=${FAMILY_QUERY}` +
        `&text=${encodeURIComponent(glyphs)}&display=swap`

      this.info?.('[google-fonts] 下载 Noto Serif SC 字体子集…')

      try {
        const cssBuffer = await fetchBuffer(cssUrl)
        const parsed = parseFontFaces(cssBuffer.toString('utf8'))
        if (!parsed.length) {
          throw new Error('Google Fonts 未返回可用的 @font-face')
        }

        const urls = [...new Set(parsed.map((face) => face.url))]
        const files = await Promise.all(urls.map(downloadFontFile))
        const fileMap = new Map(urls.map((url, index) => [url, files[index]]))

        faces = parsed.map((face) => ({
          ...face,
          file: fileMap.get(face.url)
        }))

        this.info?.(`[google-fonts] 已下载 ${faces.length} 个字体文件`)
      } catch (error) {
        faces = []
        this.warn?.(
          `[google-fonts] 下载失败，将回退系统衬线字体：${error.message}`
        )
      }
    },

    resolveId(id) {
      if (id === VIRTUAL_ID) return RESOLVED_ID
      return null
    },

    load(id) {
      if (id !== RESOLVED_ID) return null
      return generateModuleCode(faces)
    }
  }
}

