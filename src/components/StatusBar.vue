<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useTheme } from '../composables/useTheme.js'
import LollipopFace from './LollipopFace.vue'
import CalendarPopover from './CalendarPopover.vue'
import OverlayCatcher from './OverlayCatcher.vue'

const props = defineProps({
  activeApp: { type: Object, default: null },
  time: { type: String, required: true },
  date: { type: String, required: true },
  runningCount: { type: Number, default: 0 }
})

const emit = defineEmits(['toggle-launchpad', 'close-all', 'reset-desktop'])

const { theme, toggle } = useTheme()

const menuRef = ref(null)
const calendarRef = ref(null)
const triggerRef = ref(null)
const dateButtonRef = ref(null)
const menuOpen = ref(false)
const calendarOpen = ref(false)
const calendarAnchor = ref({ left: 12, top: 48 })
let menuCloseTimer = 0
let calendarCloseTimer = 0

const reduced =
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

function clearMenuTimer() {
  if (!menuCloseTimer) return
  clearTimeout(menuCloseTimer)
  menuCloseTimer = 0
}

function clearCalendarTimer() {
  if (!calendarCloseTimer) return
  clearTimeout(calendarCloseTimer)
  calendarCloseTimer = 0
}

function showMenu() {
  const node = menuRef.value
  if (!node) return
  clearMenuTimer()
  if (!node.matches(':popover-open') && typeof node.showPopover === 'function') {
    node.showPopover()
  }
  void node.offsetWidth
  node.classList.add('is-visible')
  menuOpen.value = true
}

function closeMenu(immediate = false) {
  const node = menuRef.value
  if (!node) {
    menuOpen.value = false
    return
  }
  clearMenuTimer()
  node.classList.remove('is-visible')
  menuOpen.value = false

  const hide = () => {
    if (node.matches(':popover-open') && typeof node.hidePopover === 'function') {
      node.hidePopover()
    }
  }

  if (immediate || reduced) {
    hide()
    return
  }

  menuCloseTimer = window.setTimeout(() => {
    menuCloseTimer = 0
    hide()
  }, 240)
}

function showCalendar() {
  const child = calendarRef.value
  if (!child) return
  clearCalendarTimer()
  measureCalendarAnchor()
  child.show()
  calendarOpen.value = true
}

function closeCalendar(immediate = false) {
  const child = calendarRef.value
  clearCalendarTimer()
  if (!child) {
    calendarOpen.value = false
    return
  }
  child.close(immediate || reduced)
  calendarOpen.value = false
}

function toggleMenu() {
  if (menuOpen.value) {
    closeMenu()
    return
  }
  closeCalendar(true)
  showMenu()
}

function toggleCalendar() {
  if (calendarOpen.value) {
    closeCalendar()
    return
  }
  closeMenu(true)
  showCalendar()
}

function onDocumentKeydown(event) {
  if (event.key !== 'Escape') return
  if (menuOpen.value) closeMenu()
  if (calendarOpen.value) closeCalendar()
}

function onBackdropPointerDown() {
  closeMenu()
  closeCalendar()
}

function onMenuToggle(event) {
  if (event.newState === 'closed' && menuOpen.value) menuOpen.value = false
}

function onCalendarToggle(event) {
  if (event.newState === 'closed' && calendarOpen.value) calendarOpen.value = false
}

function measureCalendarAnchor() {
  const rect = dateButtonRef.value?.getBoundingClientRect()
  if (!rect) return
  calendarAnchor.value = {
    left: Math.max(10, Math.min(rect.right - 286, window.innerWidth - 296)),
    top: rect.bottom + 10
  }
}

function hidePanels() {
  closeMenu(true)
  closeCalendar(true)
}

function handleLaunchpad() {
  emit('toggle-launchpad')
  hidePanels()
}

function handleCloseAll() {
  if (props.runningCount === 0) return
  emit('close-all')
  closeMenu()
}

function handleResetDesktop() {
  emit('reset-desktop')
  closeMenu()
}

onMounted(() => {
  document.addEventListener('keydown', onDocumentKeydown)
})

onBeforeUnmount(() => {
  clearMenuTimer()
  clearCalendarTimer()
  document.removeEventListener('keydown', onDocumentKeydown)
  closeMenu(true)
})
</script>

<template>
  <header class="status" :class="{ 'status--empty': !activeApp }">
    <div class="status__left">
      <template v-if="activeApp">
        <button
          ref="triggerRef"
          class="status__logo"
          type="button"
          aria-label="Lollipop 菜单"
          aria-haspopup="menu"
          aria-controls="lollipop-desktop-menu"
          :aria-expanded="menuOpen"
          @click="toggleMenu"
        >
          <LollipopFace :size="8" />
        </button>

        <a
          class="status__app-link"
          :href="activeApp.url"
          target="_blank"
          rel="noopener noreferrer"
          :aria-label="`在新页面打开 ${activeApp.name}`"
        >
          <span class="status__app-name">{{ activeApp.name }}</span>
          <svg
            class="status__arrow"
            viewBox="0 0 16 16"
            width="13"
            height="13"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M2.5 8h11M9.5 4l4 4-4 4" />
          </svg>
        </a>
      </template>

      <button
        v-else
        ref="triggerRef"
        class="status__brand"
        type="button"
        aria-label="Lollipop 菜单"
        aria-haspopup="menu"
        aria-controls="lollipop-desktop-menu"
        :aria-expanded="menuOpen"
        @click="toggleMenu"
      >
        Lollipop
      </button>
    </div>

    <div class="status__right">
      <button
        class="status__theme"
        type="button"
        :aria-label="`切换到${theme === 'dark' ? '浅色' : '深色'}主题`"
        @click="toggle"
      >
        <span :key="theme" class="status__theme-icon" aria-hidden="true">
          <svg v-if="theme === 'dark'" viewBox="0 0 24 24" width="15" height="15" fill="currentColor">
            <path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z" />
          </svg>
          <svg v-else viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <circle cx="12" cy="12" r="4" fill="currentColor" />
            <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
          </svg>
        </span>
      </button>

      <button
        ref="dateButtonRef"
        class="status__date"
        type="button"
        aria-label="打开日历"
        aria-haspopup="dialog"
        aria-controls="lollipop-calendar"
        :aria-expanded="calendarOpen"
        @click="toggleCalendar"
      >
        {{ date }}
      </button>
      <span class="status__time">{{ time }}</span>
    </div>

    <div
      id="lollipop-desktop-menu"
      ref="menuRef"
      class="status__menu"
      role="menu"
      aria-label="桌面菜单"
      popover="manual"
      @toggle="onMenuToggle"
    >
      <button class="status__menu-item" type="button" role="menuitem" @click="handleLaunchpad">
        <svg viewBox="0 0 20 20" width="16" height="16" fill="currentColor" aria-hidden="true">
          <rect x="3" y="3" width="4" height="4" rx="1" />
          <rect x="8" y="3" width="4" height="4" rx="1" />
          <rect x="13" y="3" width="4" height="4" rx="1" />
          <rect x="3" y="8" width="4" height="4" rx="1" />
          <rect x="8" y="8" width="4" height="4" rx="1" />
          <rect x="13" y="8" width="4" height="4" rx="1" />
          <rect x="3" y="13" width="4" height="4" rx="1" />
          <rect x="8" y="13" width="4" height="4" rx="1" />
          <rect x="13" y="13" width="4" height="4" rx="1" />
        </svg>
        <span>启动台</span>
      </button>

      <button
        class="status__menu-item"
        type="button"
        role="menuitem"
        :disabled="runningCount === 0"
        @click="handleCloseAll"
      >
        <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true">
          <path d="M5 5l10 10M15 5 5 15" />
        </svg>
        <span>关闭全部 App</span>
      </button>

      <button class="status__menu-item" type="button" role="menuitem" @click="handleResetDesktop">
        <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M4.2 7.2A6.5 6.5 0 1 1 3.8 12" />
          <path d="M4 3.5v3.8h3.8" />
        </svg>
        <span>重置桌面</span>
      </button>
    </div>

    <CalendarPopover
      ref="calendarRef"
      :anchor-left="calendarAnchor.left"
      :anchor-top="calendarAnchor.top"
      @toggle="onCalendarToggle"
    />
  </header>

  <OverlayCatcher
    :active="menuOpen || calendarOpen"
    @dismiss="onBackdropPointerDown"
  />
</template>

<style scoped>
.status {
  position: fixed;
  top: 0;
  right: 0;
  left: 0;
  z-index: var(--z-status);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  height: calc(var(--status-height) + env(safe-area-inset-top, 0px));
  padding-top: env(safe-area-inset-top, 0px);
  padding-right: max(14px, env(safe-area-inset-right, 0px));
  padding-left: max(14px, env(safe-area-inset-left, 0px));
  background: transparent;
  font-size: 13px;
  line-height: 1;
  user-select: none;
}

.status__left,
.status__right {
  display: flex;
  align-items: center;
  min-width: 0;
}

.status__left {
  flex: 1 1 auto;
  gap: 8px;
}

.status__right {
  flex: 0 0 auto;
  gap: 12px;
}

.status__brand,
.status__logo,
.status__theme {
  border-radius: 8px;
  color: var(--text-primary);
  transition:
    background-color var(--dur-fast) var(--ease-out),
    color var(--dur-fast) var(--ease-out),
    transform var(--dur-fast) var(--ease-out);
}

.status__brand {
  padding: 5px 7px;
  font-family: var(--font-brand);
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0.01em;
}

.status__brand:hover,
.status__logo:hover,
.status__theme:hover {
  background: var(--bg-hover);
}

.status__logo {
  display: grid;
  place-items: center;
  width: auto;
  min-width: 46px;
  height: 26px;
  padding: 0 9px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-pill);
  background: var(--bg-surface);
  box-shadow: 0 2px 8px -4px rgba(0, 0, 0, 0.35);
}

.status__logo:hover {
  transform: translateY(-1px);
}

.status__app-link {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  padding: 4px 6px;
  border-radius: 8px;
  color: var(--text-primary);
  transition: background-color var(--dur-fast) var(--ease-out);
}

.status__app-link:hover {
  background: var(--bg-hover);
}

.status__app-name {
  overflow: hidden;
  max-width: min(34vw, 260px);
  font-family: var(--font-brand);
  font-size: 14px;
  font-weight: 800;
  letter-spacing: 0.01em;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.status__arrow {
  flex-shrink: 0;
  color: var(--text-secondary);
  transition: transform var(--dur-fast) var(--ease-out);
}

.status__app-link:hover .status__arrow {
  color: var(--text-primary);
  transform: translateX(2px);
}

.status__theme {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  padding: 0;
  border-radius: 50%;
  color: var(--text-secondary);
}

.status__theme:hover {
  color: var(--text-primary);
}

.status__theme-icon {
  display: grid;
  place-items: center;
  animation: theme-pop var(--dur-base) var(--ease-spring);
}

.status__date,
.status__time {
  color: var(--text-primary);
  font-weight: 400;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.status__date {
  padding: 4px 6px;
  border-radius: 7px;
  font-size: 13px;
  line-height: 1;
  transition: background-color var(--dur-fast) var(--ease-out);
}

.status__date:hover,
.status__date[aria-expanded="true"] {
  background: var(--bg-hover);
}

.status__date:focus-visible,
.status__brand:focus-visible,
.status__logo:focus-visible,
.status__app-link:focus-visible,
.status__theme:focus-visible {
  outline: none;
  box-shadow: var(--focus-ring);
}

.status__menu {
  position: fixed;
  inset: auto;
  top: calc(var(--status-height) + env(safe-area-inset-top, 0px) + 8px);
  left: max(14px, env(safe-area-inset-left, 0px));
  z-index: var(--z-popover);
  width: 196px;
  margin: 0;
  padding: 6px;
  border: 1px solid var(--border-strong);
  border-radius: 14px;
  background: var(--menu-bg);
  box-shadow: var(--shadow-menu);
  backdrop-filter: blur(26px) saturate(180%);
  -webkit-backdrop-filter: blur(26px) saturate(180%);
  opacity: 0;
  transform: translateY(-14px);
  transition:
    opacity 180ms var(--ease-out),
    transform 220ms var(--ease-out);
}

.status__menu.is-visible {
  opacity: 1;
  transform: translateY(0);
}

.status__menu-item {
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

.status__menu-item:hover:not(:disabled),
.status__menu-item:focus-visible {
  background: var(--bg-hover);
  outline: none;
}

.status__menu-item:disabled {
  opacity: 0.4;
  cursor: default;
}

.status__menu-item svg {
  flex-shrink: 0;
  color: var(--text-secondary);
}

@keyframes theme-pop {
  0% {
    opacity: 0;
    transform: rotate(-90deg) scale(0.4);
  }
  100% {
    opacity: 1;
    transform: rotate(0deg) scale(1);
  }
}

@media (max-width: 760px) {
  .status__date {
    display: none;
  }
}

@media (max-width: 600px) {
  .status__time {
    display: none;
  }
}

@media (max-width: 500px) {
  .status__logo {
    display: none;
  }
}

@media (max-width: 360px) {
  .status__app-link {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .status__brand,
  .status__logo,
  .status__theme,
  .status__app-link,
  .status__arrow,
  .status__menu-item {
    transition: none;
  }

  .status__theme-icon {
    animation: none;
  }
}
</style>
