import { computed, onBeforeUnmount, reactive, ref } from 'vue'

const ACTIVE_APP_KEY = 'lollipop-desktop-active'
const MAX_IFRAMES = 5
const LOAD_TIMEOUT = 12000

/**
 * 伪桌面窗口池。
 *
 * 单主窗口内保留最近 5 个 iframe，按 LRU 淘汰非当前项；
 * 刷新页面只恢复上次打开的 App，不强行恢复全部驻留 iframe。
 */
export function useDesktop(apps) {
  const pool = reactive([])
  const activeId = ref(null)
  const launchpadOpen = ref(false)
  let accessCounter = 0

  const activeApp = computed(
    () => apps.value.find((app) => app.id === activeId.value) || null
  )
  const aliveIds = computed(() => new Set(pool.map((entry) => entry.id)))
  const runningCount = computed(() => pool.length)

  function persistActive() {
    if (typeof localStorage === 'undefined') return
    try {
      if (activeId.value) localStorage.setItem(ACTIVE_APP_KEY, activeId.value)
      else localStorage.removeItem(ACTIVE_APP_KEY)
    } catch {
      // 隐私模式下保持内存状态可用
    }
  }

  function nextAccess() {
    accessCounter += 1
    return accessCounter
  }

  function clearEntryTimer(entry) {
    if (!entry?.timer) return
    clearTimeout(entry.timer)
    entry.timer = 0
  }

  function startEntryTimer(entry) {
    clearEntryTimer(entry)
    if (typeof window === 'undefined') return
    entry.timer = window.setTimeout(() => {
      entry.timer = 0
      if (!entry.loaded) entry.error = true
    }, LOAD_TIMEOUT)
  }

  function removeEntry(id) {
    const index = pool.findIndex((entry) => entry.id === id)
    if (index < 0) return
    const [entry] = pool.splice(index, 1)
    clearEntryTimer(entry)
  }

  function evictIfNeeded() {
    while (pool.length > MAX_IFRAMES) {
      const candidates = pool.filter((entry) => entry.id !== activeId.value)
      if (!candidates.length) break
      const oldest = candidates.reduce((a, b) => (a.lastUsed <= b.lastUsed ? a : b))
      removeEntry(oldest.id)
    }
  }

  /**
   * 打开或切换到指定应用。
   *
   * 不支持 iframe 的应用直接在当前页面跳转，不进入窗口池。
   */
  function openApp(app) {
    if (!app) return
    if (launchpadOpen.value) {
      launchpadOpen.value = false
      if (typeof document !== 'undefined') {
        const node = document.getElementById('lollipop-launchpad')
        try {
          if (node?.hidePopover && node.matches(':popover-open')) node.hidePopover()
        } catch {
          // 浮层尚未打开时忽略
        }
      }
    }

    if (!app.embeddable) {
      if (typeof window !== 'undefined') window.location.href = app.url
      return
    }

    const existing = pool.find((entry) => entry.id === app.id)
    if (existing) {
      existing.lastUsed = nextAccess()
      activeId.value = app.id
      persistActive()
      return
    }

    const entry = {
      id: app.id,
      app,
      reloadKey: 0,
      loaded: false,
      error: false,
      lastUsed: nextAccess(),
      timer: 0
    }
    pool.push(entry)
    activeId.value = app.id
    persistActive()
    startEntryTimer(entry)
    evictIfNeeded()
  }

  /**
   * 退出应用并释放对应 iframe；若退出的是当前项，则切回最近使用的驻留项。
   */
  function closeApp(id) {
    removeEntry(id)
    if (activeId.value !== id) return

    const next = pool.slice().sort((a, b) => b.lastUsed - a.lastUsed)[0]
    if (next) next.lastUsed = nextAccess()
    activeId.value = next ? next.id : null
    persistActive()
  }

  function closeAll() {
    for (const entry of pool) clearEntryTimer(entry)
    pool.splice(0, pool.length)
    activeId.value = null
    persistActive()
  }

  function resetDesktop() {
    closeAll()
    launchpadOpen.value = false
    try {
      localStorage.removeItem(ACTIVE_APP_KEY)
    } catch {
      // 忽略无法清理本地存储的环境
    }
  }

  function refreshApp(id) {
    const entry = pool.find((item) => item.id === id)
    if (!entry) return
    clearEntryTimer(entry)
    entry.loaded = false
    entry.error = false
    entry.reloadKey += 1
    entry.lastUsed = nextAccess()
    startEntryTimer(entry)
  }

  function markLoaded(id) {
    const entry = pool.find((item) => item.id === id)
    if (!entry) return
    clearEntryTimer(entry)
    entry.loaded = true
    entry.error = false
  }

  function markError(id) {
    const entry = pool.find((item) => item.id === id)
    if (!entry) return
    clearEntryTimer(entry)
    entry.error = true
  }

  function openInNewTab(app) {
    if (!app || typeof window === 'undefined') return
    window.open(app.url, '_blank', 'noopener,noreferrer')
  }

  function toggleLaunchpad() {
    launchpadOpen.value = !launchpadOpen.value
  }

  function closeLaunchpad() {
    launchpadOpen.value = false
  }

  function setLaunchpadOpen(value) {
    launchpadOpen.value = Boolean(value)
  }

  function restoreLast() {
    if (typeof localStorage === 'undefined') return
    try {
      const id = localStorage.getItem(ACTIVE_APP_KEY)
      if (!id) return
      const app = apps.value.find((item) => item.id === id)
      if (app && app.embeddable) openApp(app)
      else localStorage.removeItem(ACTIVE_APP_KEY)
    } catch {
      // 本地存储不可用时从空桌面开始
    }
  }

  onBeforeUnmount(() => {
    for (const entry of pool) clearEntryTimer(entry)
  })

  return {
    pool,
    activeId,
    activeApp,
    aliveIds,
    runningCount,
    launchpadOpen,
    openApp,
    closeApp,
    closeAll,
    resetDesktop,
    refreshApp,
    markLoaded,
    markError,
    openInNewTab,
    toggleLaunchpad,
    closeLaunchpad,
    setLaunchpadOpen,
    restoreLast
  }
}

