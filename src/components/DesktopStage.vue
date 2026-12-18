<script setup>
import AppIcon from './AppIcon.vue'
import LollipopFace from './LollipopFace.vue'

defineProps({
  activeApp: { type: Object, default: null },
  pool: { type: Array, required: true },
  time: { type: String, required: true }
})

defineEmits(['iframe-load', 'iframe-error', 'retry'])
</script>

<template>
  <main class="desktop">
    <div class="desktop__wallpaper" aria-hidden="true">
      <div class="desktop__glow" />
      <div class="desktop__grid" />
      <div class="desktop__grain" />
      <div class="desktop__vignette" />
    </div>

    <Transition name="empty">
      <section v-if="!activeApp" class="desktop__empty" aria-label="Lollipop 桌面">
        <LollipopFace class="desktop__robot" size="clamp(56px, 12vw, 120px)" />
        <time class="desktop__clock">{{ time }}</time>
      </section>
    </Transition>

    <Transition name="window">
      <section v-if="activeApp" class="desktop__window" aria-label="应用窗口">
        <div
          v-for="entry in pool"
          :key="`${entry.id}-${entry.reloadKey}`"
          class="desktop__frame"
          :class="{ 'desktop__frame--active': entry.id === activeApp.id }"
          :aria-hidden="entry.id !== activeApp.id"
        >
          <iframe
            class="desktop__iframe"
            :src="entry.app.url"
            :title="entry.app.name"
            :tabindex="entry.id === activeApp.id ? 0 : -1"
            allow="clipboard-read; clipboard-write; fullscreen; autoplay; gamepad"
            allowfullscreen
            sandbox="allow-same-origin allow-scripts allow-forms allow-popups allow-modals allow-downloads allow-popups-to-escape-sandbox allow-presentation"
            @load="$emit('iframe-load', entry.id)"
            @error="$emit('iframe-error', entry.id)"
          />

          <div v-if="entry.error" class="desktop__overlay desktop__overlay--error">
            <AppIcon :app="entry.app" :size="64" />
            <p class="desktop__overlay-title">{{ entry.app.name }} 暂时无法嵌入显示</p>
            <p class="desktop__overlay-text">可以直接在新页面打开，或重新加载试试。</p>
            <div class="desktop__overlay-actions">
              <button
                class="desktop__button"
                type="button"
                @click="$emit('retry', entry.id)"
              >
                重新加载
              </button>
              <a
                class="desktop__button desktop__button--primary"
                :href="entry.app.url"
                target="_blank"
                rel="noopener noreferrer"
              >
                在新页面打开
              </a>
            </div>
          </div>

          <div v-else-if="!entry.loaded" class="desktop__overlay">
            <AppIcon :app="entry.app" :size="64" />
            <p class="desktop__overlay-title">正在打开 {{ entry.app.name }}…</p>
          </div>
        </div>
      </section>
    </Transition>
  </main>
</template>

<style scoped>
.desktop {
  position: fixed;
  inset: 0;
  z-index: var(--z-stage);
  overflow: hidden;
}

.desktop__wallpaper,
.desktop__glow,
.desktop__grid,
.desktop__grain,
.desktop__vignette {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.desktop__wallpaper {
  background: var(--wallpaper-base);
  transition: background-color var(--dur-slow) var(--ease-out);
}

.desktop__glow {
  background:
    radial-gradient(58% 52% at 14% 10%, var(--wallpaper-glow-1), transparent 72%),
    radial-gradient(52% 48% at 88% 90%, var(--wallpaper-glow-2), transparent 74%);
  mix-blend-mode: screen;
}

:root[data-theme="light"] .desktop__glow {
  mix-blend-mode: normal;
}

.desktop__grid {
  background-image:
    linear-gradient(to right, var(--wallpaper-grid-major) 1px, transparent 1px),
    linear-gradient(to bottom, var(--wallpaper-grid-major) 1px, transparent 1px),
    linear-gradient(to right, var(--wallpaper-grid-minor) 1px, transparent 1px),
    linear-gradient(to bottom, var(--wallpaper-grid-minor) 1px, transparent 1px);
  background-size:
    160px 160px,
    160px 160px,
    32px 32px,
    32px 32px;
}

.desktop__grain {
  opacity: var(--wallpaper-grain-opacity);
  mix-blend-mode: var(--wallpaper-grain-blend);
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160' viewBox='0 0 160 160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.86' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)' opacity='0.6'/%3E%3C/svg%3E");
  background-size: 160px 160px;
}

.desktop__vignette {
  background: radial-gradient(ellipse at 50% 48%, transparent 50%, var(--wallpaper-vignette) 100%);
}

.desktop__empty {
  position: absolute;
  inset: 0;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: clamp(16px, 3vh, 30px);
  padding-top: calc(
    var(--status-height) + env(safe-area-inset-top, 0px) + var(--window-gap)
  );
  padding-bottom: calc(
    var(--dock-height) + var(--dock-offset) + env(safe-area-inset-bottom, 0px) + var(--window-gap)
  );
  pointer-events: none;
}

.desktop__robot {
  pointer-events: auto;
  filter: drop-shadow(0 18px 28px rgba(0, 0, 0, 0.2));
  animation: robot-float 7s ease-in-out infinite;
  cursor: default;
}

.desktop__clock {
  font-family: var(--font-sans);
  font-size: clamp(48px, 8vw, 92px);
  font-weight: 300;
  line-height: 1;
  letter-spacing: -0.04em;
  font-variant-numeric: tabular-nums;
  color: var(--text-primary);
  opacity: 0.9;
  text-shadow: 0 2px 22px rgba(0, 0, 0, 0.08);
  user-select: none;
}

.desktop__window {
  position: absolute;
  top: calc(var(--status-height) + env(safe-area-inset-top, 0px) + var(--window-top-gap));
  right: calc(var(--window-gap) + env(safe-area-inset-right, 0px));
  bottom: calc(
    var(--dock-height) + var(--dock-offset) + env(safe-area-inset-bottom, 0px) + var(--window-gap)
  );
  left: calc(var(--window-gap) + env(safe-area-inset-left, 0px));
  z-index: 3;
  overflow: hidden;
  border: 1px solid var(--border-strong);
  border-radius: 24px;
  background: var(--window-bg);
  box-shadow: var(--shadow-window);
  transform-origin: 50% 60%;
}

.desktop__frame {
  position: absolute;
  inset: 0;
  z-index: 1;
  visibility: hidden;
  opacity: 0;
  pointer-events: none;
  content-visibility: hidden;
  transition:
    opacity 220ms var(--ease-out),
    visibility 220ms var(--ease-out);
}

.desktop__frame--active {
  z-index: 2;
  visibility: visible;
  opacity: 1;
  pointer-events: auto;
  content-visibility: visible;
}

.desktop__iframe {
  display: block;
  width: 100%;
  height: 100%;
  border: 0;
  background: var(--window-bg);
}

.desktop__overlay {
  position: absolute;
  inset: 0;
  z-index: 3;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 28px;
  text-align: center;
  background: var(--window-bg);
}

.desktop__overlay-title {
  font-family: var(--font-brand);
  font-size: 16px;
  font-weight: 800;
  color: var(--text-primary);
}

.desktop__overlay-text {
  max-width: 360px;
  font-size: 13px;
  line-height: 1.5;
  color: var(--text-secondary);
}

.desktop__overlay-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
  margin-top: 4px;
}

.desktop__button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 8px 14px;
  border: 1px solid var(--border-subtle);
  border-radius: 10px;
  background: var(--bg-surface);
  color: var(--text-primary);
  font-size: 13px;
  font-weight: 500;
  transition:
    background-color var(--dur-fast) var(--ease-out),
    transform var(--dur-fast) var(--ease-out);
}

.desktop__button:hover {
  background: var(--bg-hover);
  transform: translateY(-1px);
}

.desktop__button--primary {
  border-color: transparent;
  background: var(--accent-1);
  color: var(--accent-contrast);
}

.desktop__button--primary:hover {
  background: var(--accent-1);
  filter: brightness(1.06);
}

.desktop__button:focus-visible {
  outline: none;
  box-shadow: var(--focus-ring);
}

.empty-enter-active,
.empty-leave-active {
  transition:
    opacity 240ms var(--ease-out),
    transform 240ms var(--ease-out);
}

.empty-enter-from,
.empty-leave-to {
  opacity: 0;
  transform: scale(0.985);
}

.window-enter-active,
.window-leave-active {
  transition:
    opacity 260ms var(--ease-out),
    transform 280ms var(--ease-out);
}

.window-enter-from,
.window-leave-to {
  opacity: 0;
  transform: translateY(10px) scale(0.985);
}

@keyframes robot-float {
  0%,
  100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-6px);
  }
}

@media (max-width: 600px) {
  .desktop__window {
    border-radius: 18px;
  }

  .desktop__clock {
    font-size: clamp(42px, 13vw, 72px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .desktop__wallpaper,
  .desktop__frame,
  .empty-enter-active,
  .empty-leave-active,
  .window-enter-active,
  .window-leave-active,
  .desktop__button {
    transition: none;
  }

  .desktop__robot {
    animation: none;
  }
}
</style>

