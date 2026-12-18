<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

const props = defineProps({
  scale: { type: Number, required: true },
  panX: { type: Number, required: true },
  panY: { type: Number, required: true }
})

/** 世界坐标中的基础格宽；缩放时按 2 的幂切换，保证屏幕上的线距始终清晰。 */
const BASE_WORLD_GRID = 32
const MIN_SCREEN_GRID = 22
const MAX_SCREEN_GRID = 78

const viewport = ref({
  width: typeof window === 'undefined' ? 0 : window.innerWidth,
  height: typeof window === 'undefined' ? 0 : window.innerHeight
})

function measure() {
  viewport.value = {
    width: window.innerWidth,
    height: window.innerHeight
  }
}

onMounted(() => {
  window.addEventListener('resize', measure, { passive: true })
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', measure)
})

function mod(value, modulus) {
  return ((value % modulus) + modulus) % modulus
}

const paperStyle = computed(() => {
  let grid = BASE_WORLD_GRID * props.scale
  if (!Number.isFinite(grid) || grid <= 0) grid = BASE_WORLD_GRID

  while (grid < MIN_SCREEN_GRID) grid *= 2
  while (grid > MAX_SCREEN_GRID) grid /= 2

  const major = grid * 5
  const originX = viewport.value.width / 2 + props.panX
  const originY = viewport.value.height / 2 + props.panY

  return {
    '--grid': `${grid.toFixed(2)}px`,
    '--major': `${major.toFixed(2)}px`,
    '--grid-x': `${mod(originX, grid).toFixed(2)}px`,
    '--grid-y': `${mod(originY, grid).toFixed(2)}px`,
    '--major-x': `${mod(originX, major).toFixed(2)}px`,
    '--major-y': `${mod(originY, major).toFixed(2)}px`
  }
})
</script>

<template>
  <div class="paper" aria-hidden="true">
    <div class="paper__base" />
    <div class="paper__grid" :style="paperStyle" />
    <div class="paper__glow" />
    <div class="paper__grain" />
    <div class="paper__vignette" />
  </div>
</template>

<style scoped>
.paper {
  position: absolute;
  inset: 0;
  z-index: 0;
  overflow: hidden;
  pointer-events: none;
}

.paper__base,
.paper__grid,
.paper__glow,
.paper__grain,
.paper__vignette {
  position: absolute;
  inset: 0;
}

.paper__base {
  background: var(--paper-base);
  transition: background-color var(--dur-slow) var(--ease-out);
}

.paper__grid {
  background-image:
    linear-gradient(to right, var(--paper-grid-major) 1px, transparent 1px),
    linear-gradient(to bottom, var(--paper-grid-major) 1px, transparent 1px),
    linear-gradient(to right, var(--paper-grid-minor) 1px, transparent 1px),
    linear-gradient(to bottom, var(--paper-grid-minor) 1px, transparent 1px);
  background-size:
    var(--major) var(--major),
    var(--major) var(--major),
    var(--grid) var(--grid),
    var(--grid) var(--grid);
  background-position:
    var(--major-x) var(--major-y),
    var(--major-x) var(--major-y),
    var(--grid-x) var(--grid-y),
    var(--grid-x) var(--grid-y);
  transition: opacity var(--dur-slow) var(--ease-out);
}

.paper__glow {
  background:
    radial-gradient(58% 52% at 16% 10%, var(--paper-glow-1), transparent 72%),
    radial-gradient(52% 48% at 86% 90%, var(--paper-glow-2), transparent 74%);
  mix-blend-mode: screen;
}

:root[data-theme="light"] .paper__glow {
  mix-blend-mode: normal;
}

.paper__grain {
  opacity: var(--paper-grain-opacity);
  mix-blend-mode: var(--paper-grain-blend);
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160' viewBox='0 0 160 160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.86' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)' opacity='0.6'/%3E%3C/svg%3E");
  background-size: 160px 160px;
}

.paper__vignette {
  background: radial-gradient(ellipse at 50% 48%, transparent 50%, var(--paper-vignette) 100%);
}

@media (prefers-reduced-motion: reduce) {
  .paper__base,
  .paper__grid {
    transition: none;
  }
}
</style>

