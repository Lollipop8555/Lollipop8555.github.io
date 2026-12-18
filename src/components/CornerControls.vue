<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useTheme } from '../composables/useTheme.js'
import { useFace } from '../composables/useFace.js'
import { useGaze } from '../composables/useGaze.js'

const emit = defineEmits(['reset-layout', 'fit-view'])

const { theme, toggle } = useTheme()
const { face, enter, leave, onFocus, onBlur, cheer, pressStart } = useFace()
const candy = computed(() => face.value.eyes === 'oo')

const faceEl = ref(null)
useGaze(faceEl)

const rootRef = ref(null)
const triggerRef = ref(null)
const menuOpen = ref(false)

function closeMenu(restoreFocus = false) {
  if (!menuOpen.value) return
  menuOpen.value = false
  if (restoreFocus) triggerRef.value?.focus()
}

function toggleMenu() {
  menuOpen.value = !menuOpen.value
  cheer()
}

function handleFitView() {
  emit('fit-view')
  closeMenu(true)
}

function handleResetLayout() {
  emit('reset-layout')
  closeMenu(true)
}

function onDocumentPointerDown(event) {
  if (!menuOpen.value) return
  if (!rootRef.value?.contains(event.target)) closeMenu()
}

function onDocumentKeydown(event) {
  if (event.key === 'Escape' && menuOpen.value) closeMenu(true)
}

onMounted(() => {
  document.addEventListener('pointerdown', onDocumentPointerDown, true)
  document.addEventListener('keydown', onDocumentKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onDocumentPointerDown, true)
  document.removeEventListener('keydown', onDocumentKeydown)
})
</script>

<template>
  <div class="corners" data-ui-layer>
    <div ref="rootRef" class="corner corner--left">
      <button
        ref="triggerRef"
        class="brand"
        type="button"
        aria-haspopup="menu"
        aria-controls="brand-menu"
        :aria-expanded="menuOpen"
        aria-label="Lollipop Home 菜单"
        @mouseenter="enter"
        @mouseleave="leave"
        @focus="onFocus"
        @blur="onBlur"
        @pointerdown="pressStart"
        @click="toggleMenu"
      >
        <span class="brand__logo" aria-hidden="true">
          <span
            ref="faceEl"
            class="face"
            :class="{ 'face--candy': candy }"
            :data-mood="face.mood"
          >
            <span class="face__cell face__cell--bracket">{{ face.open }}</span>
            <span class="face__cell face__cell--eye">
              <span class="face__o">{{ face.left }}</span>
              <span v-if="candy" class="face__candy" />
            </span>
            <span class="face__cell face__cell--eye">
              <span class="face__o">{{ face.right }}</span>
              <span v-if="candy" class="face__candy" />
            </span>
            <span class="face__cell face__cell--bracket">{{ face.close }}</span>
            <span class="face__cell face__cell--wave">{{ face.handGlyph }}</span>
          </span>
        </span>

        <span class="brand__title">Lollipop</span>

        <svg
          class="brand__chevron"
          :class="{ 'brand__chevron--open': menuOpen }"
          viewBox="0 0 16 16"
          width="12"
          height="12"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M4 6l4 4 4-4" />
        </svg>
      </button>

      <Transition name="menu">
        <div v-if="menuOpen" id="brand-menu" class="menu" role="menu" aria-label="画布操作">
          <button class="menu__item" type="button" role="menuitem" @click="handleFitView">
            <span class="menu__icon" aria-hidden="true">
              <svg viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
                <path d="M7 3H3v4M13 3h4v4M17 13v4h-4M3 13v4h4" />
                <circle cx="10" cy="10" r="2.3" />
              </svg>
            </span>
            <span class="menu__copy">
              <strong>适应全部</strong>
              <small>缩放至所有徽章完整可见</small>
            </span>
          </button>

          <button
            class="menu__item menu__item--reset"
            type="button"
            role="menuitem"
            @click="handleResetLayout"
          >
            <span class="menu__icon" aria-hidden="true">
              <svg viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
                <path d="M4.2 7.2A6.5 6.5 0 1 1 3.8 12" />
                <path d="M4 3.5v3.8h3.8" />
              </svg>
            </span>
            <span class="menu__copy">
              <strong>重置布局</strong>
              <small>清除本地排列并重新居中摆放</small>
            </span>
          </button>
        </div>
      </Transition>
    </div>

    <div class="corner corner--right">
      <button
        class="theme-toggle"
        type="button"
        :aria-label="`切换到${theme === 'dark' ? '浅色' : '深色'}主题`"
        @click="toggle"
      >
        <span :key="theme" class="theme-toggle__icon" aria-hidden="true">
          <svg v-if="theme === 'dark'" viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
            <path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z" />
          </svg>
          <svg v-else viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <circle cx="12" cy="12" r="4" fill="currentColor" />
            <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
          </svg>
        </span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.corners {
  position: fixed;
  inset: 0;
  z-index: var(--z-nav);
  pointer-events: none;
}

.corner {
  position: absolute;
  pointer-events: auto;
}

.corner--left {
  top: calc(env(safe-area-inset-top, 0px) + 14px);
  left: calc(env(safe-area-inset-left, 0px) + 16px);
}

.corner--right {
  top: calc(env(safe-area-inset-top, 0px) + 14px);
  right: calc(env(safe-area-inset-right, 0px) + 16px);
}

.brand {
  display: flex;
  align-items: center;
  gap: 9px;
  height: 46px;
  padding: 5px 11px 5px 6px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-pill);
  background: var(--bg-surface);
  box-shadow: 0 10px 26px -18px rgba(0, 0, 0, 0.55);
  backdrop-filter: blur(20px) saturate(170%);
  -webkit-backdrop-filter: blur(20px) saturate(170%);
  transition:
    transform var(--dur-fast) var(--ease-out),
    border-color var(--dur-fast) var(--ease-out),
    background-color var(--dur-fast) var(--ease-out);
}

.brand:hover {
  border-color: var(--border-strong);
  transform: translateY(-1px);
}

.brand:focus-visible,
.theme-toggle:focus-visible {
  outline: 2px solid var(--accent-1);
  outline-offset: 2px;
}

.brand__logo {
  display: grid;
  place-items: center;
  width: 56px;
  height: 36px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-pill);
  background: var(--bg-surface-strong);
  box-shadow: var(--shadow-glow);
  transition: transform var(--dur-base) var(--ease-spring);
}

.brand:hover .brand__logo {
  transform: rotate(-5deg) scale(1.04);
}

.brand__title {
  font-size: 0.98rem;
  font-weight: 700;
  letter-spacing: -0.01em;
}

.brand__chevron {
  color: var(--text-tertiary);
  transition: transform var(--dur-fast) var(--ease-out), color var(--dur-fast) var(--ease-out);
}

.brand__chevron--open {
  color: var(--text-primary);
  transform: rotate(180deg);
}

.face {
  display: grid;
  grid-auto-flow: column;
  grid-template-columns: 1ch 1.4ch 1.4ch 1ch 1ch;
  place-items: center;
  font-family: var(--font-mono);
  font-size: 14px;
  line-height: 1;
  letter-spacing: 0;
  font-variant-ligatures: none;
  color: var(--text-primary);
  user-select: none;
}

.face__cell {
  position: relative;
  display: grid;
  place-items: center;
  width: 100%;
  height: 1em;
}

.face__cell--eye {
  transform: translate3d(var(--gaze-x, 0px), var(--gaze-y, 0px), 0);
}

.face__cell--bracket {
  color: var(--text-secondary);
  transition: color var(--dur-fast) var(--ease-out);
}

.brand:hover .face__cell--bracket {
  color: var(--text-primary);
}

.face__o {
  display: block;
  opacity: 1;
  transform: scale(1);
  transition:
    opacity var(--dur-fast) var(--ease-out),
    transform var(--dur-base) var(--ease-spring);
}

.brand:hover .face--candy .face__o,
.brand:focus-visible .face--candy .face__o {
  opacity: 0;
  transform: scale(0.4);
}

.face__candy {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 11px;
  height: 11px;
  margin: -5.5px 0 0 -5.5px;
  border-radius: 50%;
  background: var(--accent-gradient);
  box-shadow: 0 0 10px -2px rgba(244, 114, 182, 0.55);
  opacity: 0;
  transform: scale(0.35) rotate(-30deg);
  transition:
    opacity var(--dur-fast) var(--ease-out),
    transform var(--dur-base) var(--ease-spring);
}

.face__candy::after {
  content: "";
  position: absolute;
  top: 2px;
  left: 2.5px;
  width: 4.5px;
  height: 2.6px;
  border-radius: 50%;
  background: #fff;
  opacity: 0.6;
  transform: rotate(-18deg);
}

.brand:hover .face__candy,
.brand:focus-visible .face__candy {
  opacity: 1;
  transform: scale(1) rotate(0deg);
}

.face__cell--wave {
  transform-origin: 50% 85%;
}

.brand:hover .face__cell--wave {
  animation: face-wave 900ms var(--ease-in-out) 1;
}

@keyframes face-wave {
  0%,
  100% {
    transform: rotate(0deg) translateY(0);
  }
  30% {
    transform: rotate(14deg) translateY(-1px);
  }
  65% {
    transform: rotate(-8deg) translateY(0);
  }
}

.menu {
  position: absolute;
  top: calc(100% + 10px);
  left: 0;
  width: 252px;
  padding: 7px;
  border: 1px solid var(--border-strong);
  border-radius: 18px;
  background: var(--bg-surface-strong);
  box-shadow: var(--shadow-elevated);
  backdrop-filter: blur(24px) saturate(170%);
  -webkit-backdrop-filter: blur(24px) saturate(170%);
}

.menu__item {
  display: flex;
  align-items: center;
  gap: 11px;
  width: 100%;
  padding: 10px 10px;
  border-radius: 12px;
  text-align: left;
  transition: background-color var(--dur-fast) var(--ease-out);
}

.menu__item:hover,
.menu__item:focus-visible {
  background: var(--bg-elevated);
  outline: none;
}

.menu__icon {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  border: 1px solid var(--border-subtle);
  border-radius: 10px;
  color: var(--accent-1);
  background: var(--bg-surface);
}

.menu__item--reset .menu__icon {
  color: var(--accent-2);
}

.menu__copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.menu__copy strong {
  font-size: 0.88rem;
  font-weight: 650;
  line-height: 1.25;
}

.menu__copy small {
  font-size: 0.7rem;
  line-height: 1.35;
  color: var(--text-tertiary);
}

.menu-enter-active,
.menu-leave-active {
  transition:
    opacity 160ms var(--ease-out),
    transform 200ms var(--ease-out);
}

.menu-enter-from,
.menu-leave-to {
  opacity: 0;
  transform: translateY(-6px) scale(0.97);
}

.theme-toggle {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 1px solid var(--border-subtle);
  border-radius: 50%;
  background: var(--bg-surface);
  color: var(--text-secondary);
  box-shadow: 0 10px 26px -18px rgba(0, 0, 0, 0.55);
  backdrop-filter: blur(20px) saturate(170%);
  -webkit-backdrop-filter: blur(20px) saturate(170%);
  transition:
    transform var(--dur-fast) var(--ease-spring),
    color var(--dur-fast) var(--ease-out),
    border-color var(--dur-fast) var(--ease-out);
}

.theme-toggle:hover {
  color: var(--text-primary);
  border-color: var(--border-strong);
  transform: translateY(-2px);
}

.theme-toggle:active {
  transform: scale(0.92);
}

.theme-toggle__icon {
  display: grid;
  place-items: center;
  animation: theme-pop var(--dur-base) var(--ease-spring);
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

@media (prefers-reduced-motion: reduce) {
  .brand,
  .brand__logo,
  .brand__chevron,
  .theme-toggle,
  .menu,
  .menu__item,
  .face__o,
  .face__candy,
  .face__cell--bracket {
    transition: none;
  }

  .brand:hover .face__cell--wave,
  .theme-toggle__icon {
    animation: none;
  }
}
</style>

