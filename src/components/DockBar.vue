<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import AppIcon from './AppIcon.vue'
import OverlayCatcher from './OverlayCatcher.vue'

const props = defineProps({
  apps: { type: Array, required: true },
  activeId: { type: String, default: null },
  aliveIds: { type: Object, default: () => new Set() },
  launchpadOpen: { type: Boolean, default: false }
})

const emit = defineEmits(['select', 'refresh', 'close', 'open-new-tab'])

const LONG_PRESS_MS = 500
const MOVE_SLOP = 8

const dockRef = ref(null)
const scrollerRef = ref(null)
const menuRef = ref(null)
const menu = reactive({ open: false, app: null, x: 0, y: 0 })
const tooltip = reactive({ open: false, app: null, x: 0, y: 0 })
const magnifying = ref(false)

let pressTimer = 0
let pressStart = null
let pressApp = null
let suppressClick = false
let itemRects = []
let raf = 0
let pointerX = 0

const reducedMotion =
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

const isAlive = (id) => Boolean(props.aliveIds?.has?.(id))
const menuAlive = computed(() => Boolean(menu.app && isAlive(menu.app.id)))
let syncingMenu = false

function showMenu() {
  const node = menuRef.value
  if (!node) return
  node.style.left = `${menu.x}px`
  node.style.top = `${menu.y}px`
  node.style.right = 'auto'
  node.style.bottom = 'auto'
  node.classList.remove('is-visible')
  if (typeof node.showPopover === 'function') {
    syncingMenu = true
    try {
      if (!node.matches(':popover-open')) node.showPopover()
    } finally {
      syncingMenu = false
    }
  } else {
    node.removeAttribute('popover')
  }
  void node.offsetWidth
  node.classList.add('is-visible')
}

function hideMenu(immediate = false) {
  const node = menuRef.value
  if (!node) {
    menu.open = false
    return
  }
  node.classList.remove('is-visible')
  menu.open = false
  const hide = () => {
    if (node.matches(':popover-open') && typeof node.hidePopover === 'function') {
      syncingMenu = true
      try { node.hidePopover() } finally { syncingMenu = false }
    }
  }
  if (immediate) {
    hide()
    return
  }
  window.setTimeout(hide, 180)
}

function clearPress() {
  if (pressTimer) {
    clearTimeout(pressTimer)
    pressTimer = 0
  }
  pressStart = null
  pressApp = null
}

function hideTooltip() {
  tooltip.open = false
}

function showTooltip(event, app) {
  if (menu.open) return
  if (event.type === 'pointerenter' && event.pointerType === 'touch') return
  if (event.type === 'focus' && !event.currentTarget.matches(':focus-visible')) return
  const rect = event.currentTarget.getBoundingClientRect()
  tooltip.app = app
  tooltip.x = rect.left + rect.width / 2
  tooltip.y = rect.top - 8
  tooltip.open = true
}

function openMenu(app, clientX, clientY) {
  const width = 180
  const height = isAlive(app.id) ? 118 : 50
  const item = dockRef.value?.querySelector(
    `[data-dock-id="${typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(app.id) : app.id}"]`
  )
  const rect = item?.getBoundingClientRect()
  const anchorX = rect ? rect.left + rect.width / 2 : clientX
  const anchorY = rect ? rect.top : clientY

  menu.app = app
  menu.x = Math.min(Math.max(10, anchorX - width / 2), window.innerWidth - width - 10)
  menu.y = Math.max(10, anchorY - height - 12)
  menu.open = true
  showMenu()
}

function closeMenu() {
  hideMenu()
}

function onMenuToggle(event) {
  if (syncingMenu) return
  if (event.newState === 'closed' && menu.open) {
    menu.open = false
  }
}

function startPress(event, app) {
  if (event.pointerType === 'mouse' && event.button !== 0) return
  suppressClick = false
  clearPress()
  hideTooltip()
  pressStart = { x: event.clientX, y: event.clientY, pointerId: event.pointerId }
  pressApp = app
  pressTimer = window.setTimeout(() => {
    pressTimer = 0
    if (!pressStart || !pressApp) return
    suppressClick = true
    openMenu(pressApp, pressStart.x, pressStart.y)
  }, LONG_PRESS_MS)
}

function onWindowPointerMove(event) {
  if (!pressStart || event.pointerId !== pressStart.pointerId) return
  const dx = event.clientX - pressStart.x
  const dy = event.clientY - pressStart.y
  if (Math.hypot(dx, dy) > MOVE_SLOP) clearPress()
}

function onWindowPointerEnd(event) {
  if (pressStart && event.pointerId === pressStart.pointerId) clearPress()
}

function onItemClick(event, app) {
  if (suppressClick) {
    suppressClick = false
    event.preventDefault()
    event.stopPropagation()
    return
  }
  emit('select', app)
}

function onItemContextMenu(event, app) {
  clearPress()
  suppressClick = true
  hideTooltip()
  openMenu(app, event.clientX, event.clientY)
}

function handleOpenNewTab() {
  if (!menu.app) return
  emit('open-new-tab', menu.app)
  closeMenu()
}

function handleRefresh() {
  if (!menu.app) return
  emit('refresh', menu.app.id)
  closeMenu()
}

function handleClose() {
  if (!menu.app) return
  emit('close', menu.app.id)
  closeMenu()
}

function onWheel(event) {
  const scroller = scrollerRef.value
  if (!scroller) return
  if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return
  event.preventDefault()
  scroller.scrollLeft += event.deltaY
  hideTooltip()
}

function measureItems() {
  const scroller = scrollerRef.value
  if (!scroller) return
  itemRects = [...scroller.querySelectorAll('.dock__item')].map((item) => {
    const rect = item.getBoundingClientRect()
    return {
      wrap: item.querySelector('.dock__icon-wrap'),
      center: rect.left + rect.width / 2
    }
  })
}

function applyMagnification() {
  raf = 0
  const radius = 110
  for (const item of itemRects) {
    if (!item.wrap) continue
    const distance = Math.min(1, Math.abs(pointerX - item.center) / radius)
    const strength = 0.5 * (1 + Math.cos(Math.PI * distance))
    const scale = 1 + strength * 0.2
    item.wrap.style.setProperty('--dock-scale', scale.toFixed(3))
  }
}

function scheduleMagnification() {
  if (raf) return
  raf = requestAnimationFrame(applyMagnification)
}

function onAppsPointerEnter(event) {
  if (reducedMotion || event.pointerType === 'touch') return
  measureItems()
  magnifying.value = true
}

function onAppsPointerMove(event) {
  if (reducedMotion || event.pointerType === 'touch') return
  pointerX = event.clientX
  scheduleMagnification()
}

function onAppsPointerLeave() {
  if (raf) {
    cancelAnimationFrame(raf)
    raf = 0
  }
  magnifying.value = false
  for (const item of itemRects) {
    item.wrap?.style.setProperty('--dock-scale', '1')
  }
  itemRects = []
}

function onScrollerScroll() {
  hideTooltip()
  if (!magnifying.value) return
  measureItems()
  scheduleMagnification()
}

function onWindowResize() {
  hideMenu(true)
  hideTooltip()
  if (magnifying.value) {
    measureItems()
    scheduleMagnification()
  }
}

function onDocumentKeydown(event) {
  if (event.key === 'Escape' && menu.open) hideMenu()
}

onMounted(() => {
  window.addEventListener('pointermove', onWindowPointerMove, { passive: true })
  window.addEventListener('pointerup', onWindowPointerEnd)
  window.addEventListener('pointercancel', onWindowPointerEnd)
  window.addEventListener('resize', onWindowResize, { passive: true })
  document.addEventListener('keydown', onDocumentKeydown)

  const scroller = scrollerRef.value
  if (scroller) {
    scroller.addEventListener('wheel', onWheel, { passive: false })
    scroller.addEventListener('scroll', onScrollerScroll, { passive: true })
  }
})

onBeforeUnmount(() => {
  clearPress()
  window.removeEventListener('pointermove', onWindowPointerMove)
  window.removeEventListener('pointerup', onWindowPointerEnd)
  window.removeEventListener('pointercancel', onWindowPointerEnd)
  window.removeEventListener('resize', onWindowResize)
  document.removeEventListener('keydown', onDocumentKeydown)

  const scroller = scrollerRef.value
  if (scroller) {
    scroller.removeEventListener('wheel', onWheel)
    scroller.removeEventListener('scroll', onScrollerScroll)
  }
})
</script>

<template>
  <nav
    ref="dockRef"
    class="dock"
    :class="{ 'dock--magnifying': magnifying }"
    aria-label="应用 Dock"
  >
    <button
      class="dock__launchpad"
      :class="{ 'dock__launchpad--active': launchpadOpen }"
      type="button"
      aria-label="打开启动台"
      title="启动台"
      aria-haspopup="dialog"
      aria-controls="lollipop-launchpad"
      :aria-expanded="launchpadOpen"
      popovertarget="lollipop-launchpad"
      popovertargetaction="toggle"
    >
      <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">
        <rect x="4" y="4" width="4" height="4" rx="1.2" />
        <rect x="10" y="4" width="4" height="4" rx="1.2" />
        <rect x="16" y="4" width="4" height="4" rx="1.2" />
        <rect x="4" y="10" width="4" height="4" rx="1.2" />
        <rect x="10" y="10" width="4" height="4" rx="1.2" />
        <rect x="16" y="10" width="4" height="4" rx="1.2" />
        <rect x="4" y="16" width="4" height="4" rx="1.2" />
        <rect x="10" y="16" width="4" height="4" rx="1.2" />
        <rect x="16" y="16" width="4" height="4" rx="1.2" />
      </svg>
    </button>

    <span class="dock__divider" aria-hidden="true" />

    <div
      ref="scrollerRef"
      class="dock__apps"
      @pointerenter="onAppsPointerEnter"
      @pointermove="onAppsPointerMove"
      @pointerleave="onAppsPointerLeave"
    >
      <button
        v-for="app in apps"
        :key="app.id"
        class="dock__item"
        :class="{
          'dock__item--active': app.id === activeId,
          'dock__item--alive': isAlive(app.id)
        }"
        type="button"
        :data-dock-id="app.id"
        :aria-label="app.name"
        @pointerdown="startPress($event, app)"
        @contextmenu.prevent="onItemContextMenu($event, app)"
        @click="onItemClick($event, app)"
        @pointerenter="showTooltip($event, app)"
        @pointerleave="hideTooltip"
        @focus="showTooltip($event, app)"
        @blur="hideTooltip"
      >
        <span class="dock__icon-wrap">
          <AppIcon :app="app" :size="52" />
        </span>
        <span
          class="dock__indicator"
          :class="{
            'dock__indicator--alive': isAlive(app.id),
            'dock__indicator--active': app.id === activeId
          }"
          aria-hidden="true"
        />
      </button>
    </div>
  </nav>

  <div
    v-show="menu.open && menu.app"
    ref="menuRef"
    class="dock__menu"
    role="menu"
    popover="manual"
    tabindex="-1"
    @toggle="onMenuToggle"
  >
      <button class="dock__menu-item" type="button" role="menuitem" @click="handleOpenNewTab">
        <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M4.5 11.5 11.5 4.5M5.5 4.5h6v6" />
        </svg>
        <span>新页面打开</span>
      </button>

      <button v-if="menuAlive" class="dock__menu-item" type="button" role="menuitem" @click="handleRefresh">
        <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M3.4 6.2A5.2 5.2 0 1 1 3 9.6" />
          <path d="M3.2 3v3.2h3.2" />
        </svg>
        <span>刷新</span>
      </button>

      <button
        v-if="menuAlive"
        class="dock__menu-item dock__menu-item--danger"
        type="button"
        role="menuitem"
        @click="handleClose"
      >
        <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true">
          <path d="M4 4l8 8M12 4l-8 8" />
        </svg>
        <span>退出</span>
      </button>
  </div>

  <OverlayCatcher :active="menu.open" @dismiss="closeMenu" />

  <Transition name="dock-tip">
    <div
      v-if="tooltip.open && tooltip.app"
      class="dock__tooltip"
      :style="{ left: `${tooltip.x}px`, top: `${tooltip.y}px` }"
    >
      {{ tooltip.app.name }}
    </div>
  </Transition>
</template>

<style scoped>
.dock {
  position: fixed;
  bottom: calc(env(safe-area-inset-bottom, 0px) + var(--dock-offset));
  left: 50%;
  z-index: var(--z-dock);
  isolation: isolate;
  display: flex;
  align-items: flex-end;
  gap: 8px;
  max-width: calc(
    100vw - 20px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px)
  );
  padding: 8px 10px 2px;
  border: 1px solid var(--border-strong);
  border-radius: 24px;
  background: var(--dock-bg);
  box-shadow: var(--shadow-dock);
  transform: translateX(-50%);
  user-select: none;
}

.dock::before {
  content: "";
  position: absolute;
  inset: 0;
  z-index: 0;
  border-radius: inherit;
  pointer-events: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160' viewBox='0 0 160 160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.86' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)' opacity='0.6'/%3E%3C/svg%3E");
  background-size: 140px 140px;
  opacity: var(--glass-noise-opacity);
  mix-blend-mode: var(--glass-noise-blend);
}

.dock > * {
  position: relative;
  z-index: 1;
}

.dock__launchpad {
  display: grid;
  place-items: center;
  align-self: flex-start;
  margin-top: 1px;
  flex-shrink: 0;
  width: 50px;
  height: 50px;
  border: 1px solid var(--border-subtle);
  border-radius: 15px;
  background: var(--bg-surface);
  color: var(--text-primary);
  box-shadow:
    0 2px 4px rgba(0, 0, 0, 0.28),
    0 1px 2px rgba(0, 0, 0, 0.2),
    inset 0 1px 0 rgba(255, 255, 255, 0.2);
  transition:
    transform var(--dur-fast) var(--ease-out),
    background-color var(--dur-fast) var(--ease-out);
}

.dock__launchpad:hover {
  background: var(--bg-elevated);
  transform: translateY(-3px) scale(1.06);
}

.dock__launchpad--active {
  background: var(--accent-1);
  color: var(--accent-contrast);
  border-color: transparent;
}

.dock__launchpad:focus-visible {
  outline: none;
  box-shadow: var(--focus-ring);
}

.dock__divider {
  align-self: flex-start;
  margin-top: 8px;
  flex-shrink: 0;
  width: 1px;
  height: 36px;
  background: var(--border-subtle);
}

.dock__apps {
  display: flex;
  align-items: flex-end;
  gap: 6px;
  min-width: 0;
  overflow-x: auto;
  overflow-y: hidden;
  margin-top: -16px;
  padding: 16px 4px 5px;
  overscroll-behavior: contain;
  scrollbar-width: none;
  scroll-behavior: smooth;
}

.dock__apps::-webkit-scrollbar {
  display: none;
}

.dock__item {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: var(--dock-icon-size, 52px);
  height: var(--dock-icon-size, 52px);
  padding: 0;
  border: none;
  border-radius: 14px;
  background: none;
  color: inherit;
  cursor: pointer;
  outline: none;
  -webkit-touch-callout: none;
  -webkit-tap-highlight-color: transparent;
}

.dock__icon-wrap {
  display: block;
  border-radius: 15px;
  transform-origin: 50% 100%;
  transform: translateY(calc((var(--dock-scale, 1) - 1) * -16px)) scale(var(--dock-scale, 1));
  transition: transform 180ms var(--ease-out);
}

.dock--magnifying .dock__icon-wrap {
  transition: transform 50ms linear;
}

.dock__icon-wrap .app-icon {
  width: var(--dock-icon-size, 52px);
  height: var(--dock-icon-size, 52px);
  border-radius: 15px;
  box-shadow:
    0 2px 3px rgba(0, 0, 0, 0.28),
    0 1px 1px rgba(0, 0, 0, 0.24),
    inset 0 0 0 1px rgba(255, 255, 255, 0.18);
}

.dock__item:focus-visible .dock__icon-wrap {
  transform: translateY(-3px) scale(1.08);
  outline: 2px solid var(--accent-1);
  outline-offset: 3px;
}

.dock__indicator {
  position: absolute;
  bottom: -5px;
  left: 50%;
  width: 7px;
  height: 3px;
  border-radius: var(--radius-pill);
  background: var(--text-primary);
  opacity: 0;
  pointer-events: none;
  transform: translateX(-50%) scaleX(0.7);
  transition:
    opacity var(--dur-fast) var(--ease-out),
    transform var(--dur-fast) var(--ease-out);
}

.dock__indicator--alive {
  opacity: 0.38;
  transform: translateX(-50%) scaleX(0.9);
}

.dock__indicator--active {
  opacity: 0.82;
  transform: translateX(-50%) scaleX(1);
}

.dock__menu {
  position: fixed;
  inset: auto;
  margin: 0;
  z-index: var(--z-popover);
  width: 180px;
  padding: 6px;
  border: 1px solid var(--border-strong);
  border-radius: 14px;
  background: var(--menu-bg);
  box-shadow: var(--shadow-menu);
  backdrop-filter: blur(26px) saturate(180%);
  -webkit-backdrop-filter: blur(26px) saturate(180%);
  opacity: 0;
  transform: translateY(14px);
  transition:
    opacity 180ms var(--ease-out),
    transform 220ms var(--ease-out);
}

.dock__menu.is-visible {
  opacity: 1;
  transform: translateY(0);
}

.dock__menu-item {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  padding: 8px 9px;
  border-radius: 9px;
  color: var(--text-primary);
  font-size: 13px;
  text-align: left;
  transition: background-color var(--dur-fast) var(--ease-out);
}

.dock__menu-item:hover,
.dock__menu-item:focus-visible {
  background: var(--bg-hover);
  outline: none;
}

.dock__menu-item svg {
  flex-shrink: 0;
  color: var(--text-secondary);
}

.dock__menu-item--danger {
  color: var(--danger);
}

.dock__menu-item--danger svg {
  color: currentColor;
}

.dock__tooltip {
  position: fixed;
  z-index: calc(var(--z-popover) + 1);
  padding: 5px 10px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-pill);
  background: var(--tooltip-bg);
  box-shadow: var(--shadow-tooltip);
  color: var(--text-primary);
  font-size: 12px;
  line-height: 1.2;
  white-space: nowrap;
  pointer-events: none;
  backdrop-filter: blur(18px) saturate(160%);
  -webkit-backdrop-filter: blur(18px) saturate(160%);
  transform: translate(-50%, -100%);
}

.dock-tip-enter-active,
.dock-tip-leave-active {
  transition:
    opacity 140ms var(--ease-out),
    transform 160ms var(--ease-out);
}

.dock-tip-enter-from,
.dock-tip-leave-to {
  opacity: 0;
  transform: translate(-50%, calc(-100% + 4px));
}

@media (max-width: 600px) {
  .dock {
    gap: 6px;
    padding: 6px 8px 2px;
    border-radius: 20px;
  }

  .dock__launchpad {
    width: 44px;
    height: 44px;
    border-radius: 13px;
  }

  .dock__apps {
    margin-top: -14px;
    padding: 14px 4px 4px;
    gap: 4px;
  }

  .dock__divider {
    margin-top: 5px;
  }

  .dock__icon-wrap .app-icon {
    width: var(--dock-icon-size, 46px);
    height: var(--dock-icon-size, 46px);
    border-radius: 13px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .dock__launchpad,
  .dock__icon-wrap,
  .dock__indicator,
  .dock__menu-item,
  .dock-menu-enter-active,
  .dock-menu-leave-active,
  .dock-tip-enter-active,
  .dock-tip-leave-active {
    transition: none;
  }
}
</style>

