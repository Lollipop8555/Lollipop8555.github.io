import fs from 'node:fs/promises'
import path from 'node:path'
import crypto from 'node:crypto'

const PUBLIC_ROOT = path.resolve('public')

function normalizePath(filePath) {
  return filePath.split(path.sep).join('/')
}

function digest(input) {
  return crypto.createHash('sha256').update(input).digest('hex').slice(0, 12)
}

async function listPublicFiles(directory, prefix = '') {
  let entries
  try {
    entries = await fs.readdir(directory, { withFileTypes: true })
  } catch {
    return []
  }

  const files = []
  for (const entry of entries) {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name
    if (entry.isDirectory()) {
      files.push(...(await listPublicFiles(path.join(directory, entry.name), relative)))
    } else if (entry.isFile()) {
      files.push(relative)
    }
  }
  return files
}

function renderServiceWorker(buildId, precache) {
  return `/* 由 vite-plugins/pwa.js 在构建时自动生成，请勿手工修改。 */
const CACHE_PREFIX = 'lollipop-home-'
const RUNTIME_PREFIX = 'lollipop-runtime-'
const CACHE_NAME = CACHE_PREFIX + ${JSON.stringify(buildId)}
const RUNTIME_CACHE = RUNTIME_PREFIX + ${JSON.stringify(buildId)}
const SCOPE = self.registration.scope
const INDEX_URL = new URL('./index.html', SCOPE).href
const SCOPE_URL = new URL('./', SCOPE).href
const SCOPE_PATH = new URL(SCOPE_URL).pathname
const INDEX_PATH = new URL(INDEX_URL).pathname
const SCOPE_BARE_PATH = SCOPE_PATH.endsWith('/') ? SCOPE_PATH.slice(0, -1) : SCOPE_PATH
const PRECACHE = ${JSON.stringify(precache)}
  .map((asset) => new URL(asset, SCOPE).href)
const PRECACHE_SET = new Set(PRECACHE)
const RUNTIME_LIMIT = 160

async function putRuntime(request, response) {
  if (!response || !response.ok || response.status === 206) return
  if (response.redirected) return
  if (request.headers.has('range')) return
  if (PRECACHE_SET.has(request.url)) return

  const cache = await caches.open(RUNTIME_CACHE)
  await cache.put(request, response)
  const keys = await cache.keys()
  if (keys.length > RUNTIME_LIMIT) {
    await Promise.all(
      keys.slice(0, keys.length - RUNTIME_LIMIT).map((key) => cache.delete(key))
    )
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => (
            (key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME) ||
            (key.startsWith(RUNTIME_PREFIX) && key !== RUNTIME_CACHE)
          ))
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  if (request.mode === 'navigate') {
    const isPortal = (
      url.pathname === SCOPE_PATH ||
      (SCOPE_BARE_PATH && url.pathname === SCOPE_BARE_PATH) ||
      url.pathname === INDEX_PATH
    )

    event.respondWith(
      fetch(request)
        .then(async (response) => {
          if (!response || !response.ok) {
            const fallback = isPortal
              ? await caches.match(INDEX_URL)
              : await caches.match(request)
            return fallback || response
          }

          if (isPortal) {
            const copy = response.clone()
            caches.open(CACHE_NAME).then((cache) => cache.put(INDEX_URL, copy))
          } else {
            putRuntime(request, response.clone()).catch(() => {})
          }
          return response
        })
        .catch(async () => {
          const fallback = isPortal
            ? await caches.match(INDEX_URL)
            : await caches.match(request)
          return fallback || Response.error()
        })
    )
    return
  }

  event.respondWith(
    (async () => {
      const cached = await caches.match(request)
      if (cached) {
        fetch(request)
          .then((response) => {
            if (response && response.ok) return putRuntime(request, response.clone())
          })
          .catch(() => {})
        return cached
      }

      try {
        const response = await fetch(request)
        if (response && response.ok) {
          putRuntime(request, response.clone()).catch(() => {})
        }
        return response
      } catch {
        return Response.error()
      }
    })()
  )
})
`
}

/**
 * PWA 产物插件。
 *
 * 在 Vite 输出所有静态资源后，汇总构建产物与 public 目录文件，生成带内容
 * 版本号的 Service Worker，并将入口页面与全部静态资源加入预缓存。
 */
export function pwa() {
  let base = '/'
  let indexTemplateHash = ''

  return {
    name: 'lollipop:pwa',
    apply: 'build',

    configResolved(config) {
      base = config.base || '/'
    },

    async buildStart() {
      try {
        indexTemplateHash = digest(await fs.readFile(path.resolve('index.html')))
      } catch {
        indexTemplateHash = ''
      }
    },

    async generateBundle(_outputOptions, bundle) {
      const files = new Map()

      for (const [fileName, item] of Object.entries(bundle)) {
        if (fileName === 'sw.js' || fileName.endsWith('.map')) continue
        const source = item.type === 'chunk' ? item.code : item.source
        files.set(normalizePath(fileName), digest(source))
      }

      for (const relative of await listPublicFiles(PUBLIC_ROOT)) {
        const content = await fs.readFile(path.join(PUBLIC_ROOT, relative))
        files.set(normalizePath(relative), digest(content))
      }

      const names = [...files.keys()].sort()
      const buildId = digest(
        [base, indexTemplateHash, ...names.map((name) => `${name}:${files.get(name)}`)]
          .join('\n')
      )
      const precache = [
        ...new Set(['./index.html', ...names.map((name) => `./${name}`)])
      ]

      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: renderServiceWorker(buildId, precache)
      })
      this.info?.(`[pwa] 已生成 sw.js（预缓存 ${precache.length} 个文件）`)
    }
  }
}

