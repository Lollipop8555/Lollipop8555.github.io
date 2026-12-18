/**
 * 仅在正式构建产物中注册 Service Worker。
 *
 * 开发环境不启用缓存，避免 Vite 热更新被旧资源拦截。
 */
export function registerServiceWorker() {
  if (import.meta.env.DEV) return
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return

  window.addEventListener(
    'load',
    () => {
      const base = import.meta.env.BASE_URL || '/'
      navigator.serviceWorker
        .register(`${base}sw.js`, {
          scope: base,
          updateViaCache: 'none'
        })
        .catch((error) => {
          console.warn('[pwa] Service Worker 注册失败：', error)
        })
    },
    { once: true }
  )
}

