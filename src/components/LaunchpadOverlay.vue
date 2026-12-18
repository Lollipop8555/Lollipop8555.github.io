<script setup>
import { ref } from 'vue'
import AppIcon from './AppIcon.vue'

const props = defineProps({
  apps: { type: Array, required: true },
  aliveIds: { type: Object, default: () => new Set() },
  activeId: { type: String, default: null }
})

const emit = defineEmits(['select', 'open-change'])

const rootRef = ref(null)
const dialogRef = ref(null)

const isAlive = (id) => Boolean(props.aliveIds?.has?.(id))

function close() {
  const node = rootRef.value
  if (node) {
    node.classList.remove('is-visible')
    const hide = () => {
      if (node.matches(':popover-open') && typeof node.hidePopover === 'function') {
        node.hidePopover()
      }
      emit('open-change', false)
    }
    if (reduced) {
      hide()
    } else {
      window.setTimeout(() => {
        hide()
      }, 240)
    }
    return
  }
  emit('open-change', false)
}

function onToggle(event) {
  const open = event.newState === 'open'
  emit('open-change', open)
  if (open) {
    const node = rootRef.value
    requestAnimationFrame(() => {
      node?.classList.add('is-visible')
      dialogRef.value?.focus?.()
    })
  } else {
    rootRef.value?.classList.remove('is-visible')
  }
}

function onBackdropPointerDown(event) {
  if (event.target === rootRef.value) close()
}

function select(app) {
  emit('select', app)
  close()
}

const reduced =
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches
</script>

<template>
  <div
    id="lollipop-launchpad"
    ref="rootRef"
    class="launchpad"
    popover="auto"
    role="presentation"
    @toggle="onToggle"
    @pointerdown="onBackdropPointerDown"
  >
    <section
      ref="dialogRef"
      class="launchpad__dialog"
      role="dialog"
      aria-modal="true"
      aria-label="启动台"
      tabindex="-1"
    >
      <header class="launchpad__header">
        <h2 class="launchpad__title">启动台</h2>
        <button class="launchpad__close" type="button" aria-label="关闭启动台" @click="close">
          <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
            <path d="M4 4l8 8M12 4l-8 8" />
          </svg>
        </button>
      </header>

      <div class="launchpad__grid">
        <button
          v-for="app in apps"
          :key="app.id"
          class="launchpad__item"
          :class="{
            'launchpad__item--active': app.id === activeId,
            'launchpad__item--alive': isAlive(app.id)
          }"
          type="button"
          @click="select(app)"
        >
          <span class="launchpad__icon">
            <AppIcon :app="app" :size="76" />
          </span>
          <span class="launchpad__name">{{ app.name }}</span>
          <span
            class="launchpad__dot"
            :class="{ 'launchpad__dot--visible': isAlive(app.id) }"
            aria-hidden="true"
          />
        </button>
      </div>
    </section>
  </div>

</template>

<style scoped>
.launchpad {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  max-width: none;
  max-height: none;
  margin: 0;
  border: 0;
  display: grid;
  place-items: center;
  padding:
    calc(var(--status-height) + env(safe-area-inset-top, 0px) + 16px)
    24px
    calc(var(--dock-height) + env(safe-area-inset-bottom, 0px) + 16px);
  background: var(--overlay-bg);
  color: var(--text-primary);
  opacity: 0;
  transform: translateY(18px);
  transition:
    opacity 180ms var(--ease-out),
    transform 220ms var(--ease-out);
}

.launchpad.is-visible {
  opacity: 1;
  transform: translateY(0);
}

.launchpad:not(:popover-open) {
  display: none;
}

.launchpad__dialog {
  position: relative;
  isolation: isolate;
  display: flex;
  flex-direction: column;
  width: min(1120px, 100%);
  height: min(760px, 100%);
  max-height: 100%;
  overflow: hidden;
  border: 1px solid var(--border-strong);
  border-radius: 28px;
  background: var(--launchpad-bg);
  box-shadow: var(--shadow-launchpad);
}

.launchpad__dialog::before {
  content: "";
  position: absolute;
  inset: 0;
  z-index: 0;
  border-radius: inherit;
  pointer-events: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160' viewBox='0 0 160 160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.86' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)' opacity='0.6'/%3E%3C/svg%3E");
  background-size: 150px 150px;
  opacity: var(--glass-noise-opacity);
  mix-blend-mode: var(--glass-noise-blend);
}

.launchpad__dialog > * {
  position: relative;
  z-index: 1;
}

.launchpad__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 20px 24px 10px 28px;
}

.launchpad__title {
  font-family: var(--font-brand);
  font-size: 20px;
  font-weight: 600;
  letter-spacing: 0.01em;
  color: var(--text-primary);
}

.launchpad__close {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  padding: 0;
  border: 1px solid var(--border-subtle);
  border-radius: 50%;
  background: var(--bg-surface);
  color: var(--text-secondary);
  transition:
    background-color var(--dur-fast) var(--ease-out),
    color var(--dur-fast) var(--ease-out),
    transform var(--dur-fast) var(--ease-out);
}

.launchpad__close:hover {
  background: var(--bg-hover);
  color: var(--text-primary);
  transform: scale(1.05);
}

.launchpad__close:focus-visible {
  outline: none;
  box-shadow: var(--focus-ring);
}

.launchpad__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(112px, 1fr));
  align-content: start;
  gap: 24px 16px;
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding: 14px 26px 28px;
  scrollbar-width: thin;
  scrollbar-color: var(--border-strong) transparent;
}

.launchpad__grid::-webkit-scrollbar {
  width: 8px;
}

.launchpad__grid::-webkit-scrollbar-thumb {
  border-radius: 999px;
  background: var(--border-strong);
}

.launchpad__item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 9px;
  padding: 12px 6px 8px;
  border-radius: 18px;
  color: inherit;
  transition:
    background-color var(--dur-fast) var(--ease-out),
    transform var(--dur-fast) var(--ease-out);
}

.launchpad__item:hover {
  background: var(--bg-hover);
  transform: translateY(-2px);
}

.launchpad__item:focus-visible {
  outline: none;
  background: var(--bg-hover);
  box-shadow: var(--focus-ring);
}

.launchpad__icon {
  display: block;
  border-radius: 20px;
  transition: transform var(--dur-base) var(--ease-spring);
}

.launchpad__item:hover .launchpad__icon {
  transform: scale(1.04);
}

.launchpad__icon .app-icon {
  width: var(--launchpad-icon-size, 76px);
  height: var(--launchpad-icon-size, 76px);
  border-radius: 20px;
  box-shadow:
    0 4px 8px -4px rgba(0, 0, 0, 0.4),
    0 1px 3px rgba(0, 0, 0, 0.22),
    inset 0 0 0 1px rgba(255, 255, 255, 0.2);
}

.launchpad__name {
  overflow: hidden;
  max-width: 100%;
  font-family: var(--font-brand);
  font-size: 13px;
  font-weight: 800;
  line-height: 1.3;
  text-align: center;
  white-space: nowrap;
  text-overflow: ellipsis;
  color: var(--text-primary);
}

.launchpad__dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--accent-1);
  opacity: 0;
  transition: opacity var(--dur-fast) var(--ease-out);
}

.launchpad__dot--visible {
  opacity: 0.85;
}

@media (max-width: 700px) {
  .launchpad {
    padding:
      calc(var(--status-height) + env(safe-area-inset-top, 0px) + 8px)
      8px
      calc(var(--dock-height) + env(safe-area-inset-bottom, 0px) + 8px);
  }

  .launchpad__dialog {
    border-radius: 22px;
  }

  .launchpad__header {
    padding: 14px 14px 8px 18px;
  }

  .launchpad__title {
    font-size: 17px;
  }

  .launchpad__grid {
    grid-template-columns: repeat(auto-fill, minmax(84px, 1fr));
    gap: 14px 8px;
    padding: 10px 12px 18px;
  }

  .launchpad__item {
    gap: 6px;
    padding: 8px 4px 6px;
    border-radius: 14px;
  }

  .launchpad__icon .app-icon {
    width: var(--launchpad-icon-size, 58px);
    height: var(--launchpad-icon-size, 58px);
    border-radius: 15px;
  }

  .launchpad__name {
    font-size: 11px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .launchpad {
    transition: none;
  }

  .launchpad__close,
  .launchpad__item,
  .launchpad__icon,
  .launchpad__dot {
    transition: none;
  }
}
</style>

