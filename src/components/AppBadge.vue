<script setup>
import { computed, ref, watch } from 'vue'
import { BADGE_SIZE } from '../data/canvas.js'
import { formatUrlForInscription } from '../utils/url.js'

const props = defineProps({
  app: { type: Object, required: true },
  position: { type: Object, default: () => ({ x: 0, y: 0 }) },
  zIndex: { type: Number, default: 1 },
  dragging: { type: Boolean, default: false }
})

const iconOk = ref(true)

watch(
  () => props.app.icon,
  () => {
    iconOk.value = true
  }
)

const showIcon = computed(() => Boolean(props.app.icon) && iconOk.value)
const initial = computed(() => Array.from(props.app.name || '?')[0] || '?')
const inscriptionText = computed(() => formatUrlForInscription(props.app.url))
const arcId = computed(
  () => `badge-arc-${String(props.app.id).replace(/[^a-zA-Z0-9_-]/g, '-')}`
)

function isWideChar(char) {
  return /[\u2e80-\u9fff\uac00-\ud7af]/.test(char)
}

function textUnits(text) {
  let units = 0
  for (const char of text) {
    units += isWideChar(char) ? 1 : 0.56
  }
  return units
}

function fitArcName(name, maxUnits) {
  const chars = Array.from(name || '')
  const fullText = chars.join('')
  if (textUnits(fullText) <= maxUnits) return fullText

  let result = ''
  let used = 0
  for (const char of chars) {
    const next = isWideChar(char) ? 1 : 0.56
    if (used + next > maxUnits - 0.6) break
    result += char
    used += next
  }
  return `${result}…`
}

const displayName = computed(() => fitArcName(props.app.name, 12.6))

const NAME_TRACKING = 0.08
const INSCRIPTION_TRACKING = 0.04

const NAME_BAND = Object.freeze({
  radius: 39.6,
  textRadius: 43,
  strokeWidth: 13.2,
  margin: 3
})

const INSCRIPTION_BAND = Object.freeze({
  radius: 43.2,
  textRadius: 41.6,
  strokeWidth: 8.4,
  margin: 3
})

function measuredUnits(text, tracking) {
  const count = Array.from(text).length
  return Math.max(textUnits(text) + Math.max(count - 1, 0) * tracking, 1)
}

const nameFontSize = computed(() => {
  return Math.max(5.6, Math.min(8.6, 78 / measuredUnits(displayName.value, NAME_TRACKING)))
})

const inscriptionFontSize = computed(() => {
  return Math.max(
    3.6,
    Math.min(5, 128 / measuredUnits(inscriptionText.value, INSCRIPTION_TRACKING))
  )
})

function polarPoint(radius, angleDegrees) {
  const radians = (angleDegrees * Math.PI) / 180
  return {
    x: 50 + radius * Math.cos(radians),
    y: 50 + radius * Math.sin(radians)
  }
}

function buildArcBand(radius, centerAngle, halfSpan, sweep) {
  const startAngle = sweep === 1 ? centerAngle - halfSpan : centerAngle + halfSpan
  const endAngle = sweep === 1 ? centerAngle + halfSpan : centerAngle - halfSpan
  const start = polarPoint(radius, startAngle)
  const end = polarPoint(radius, endAngle)
  const largeArc = halfSpan > 90 ? 1 : 0

  return [
    'M',
    start.x.toFixed(2),
    start.y.toFixed(2),
    'A',
    radius,
    radius,
    '0',
    largeArc,
    sweep,
    end.x.toFixed(2),
    end.y.toFixed(2)
  ].join(' ')
}

/**
 * 计算圆角弧形背景带的中心线端点。
 *
 * 圆头描边在端点处的横向延伸量为：
 *   R·sin(θ) + cap·cos(θ)
 * 令它等于文字端点横坐标加上固定留白，即可反解 θ：
 *   θ = asin(target / hypot(R, cap)) - atan2(cap, R)
 * 这样弧形背景左右两侧刚好贴近文字，不会出现明显超出。
 */
function buildTextBandPath(text, fontSize, tracking, centerAngle, sweep, band) {
  const width = fontSize * measuredUnits(text, tracking)
  const textEndX = band.textRadius * Math.sin(width / (2 * band.textRadius))
  const cap = band.strokeWidth / 2
  const hypotenuse = Math.hypot(band.radius, cap)
  const target = Math.max(0, Math.min(hypotenuse, textEndX + band.margin))
  const halfAngle = Math.max(
    0.02,
    Math.asin(target / hypotenuse) - Math.atan2(cap, band.radius)
  )
  return buildArcBand(band.radius, centerAngle, (halfAngle * 180) / Math.PI, sweep)
}

const topBandPath = computed(() =>
  buildTextBandPath(
    inscriptionText.value,
    inscriptionFontSize.value,
    INSCRIPTION_TRACKING,
    270,
    1,
    INSCRIPTION_BAND
  )
)

const bottomBandPath = computed(() =>
  buildTextBandPath(
    displayName.value,
    nameFontSize.value,
    NAME_TRACKING,
    90,
    0,
    NAME_BAND
  )
)

const badgeStyle = computed(() => {
  const x = props.position?.x ?? 0
  const y = props.position?.y ?? 0
  return {
    width: `${BADGE_SIZE}px`,
    height: `${BADGE_SIZE}px`,
    transform: `translate3d(${(x - BADGE_SIZE / 2).toFixed(2)}px, ${(y - BADGE_SIZE / 2).toFixed(2)}px, 0)`,
    zIndex: props.zIndex
  }
})
</script>

<template>
  <a
    class="badge"
    :class="{ 'badge--dragging': dragging }"
    :href="app.url"
    :style="badgeStyle"
    :data-app-id="app.id"
    :aria-label="app.name"
    draggable="false"
    @dragstart.prevent
  >
    <span class="badge__shell">
      <span class="badge__icon" :class="{ 'badge__icon--fallback': !showIcon }">
        <img
          v-if="showIcon"
          class="badge__icon-img"
          :src="app.icon"
          alt=""
          draggable="false"
          decoding="async"
          @error="iconOk = false"
        />
        <span v-else class="badge__fallback">
          <span v-if="app.emoji" class="badge__emoji" aria-hidden="true">{{ app.emoji }}</span>
          <span v-else class="badge__initial" aria-hidden="true">{{ initial }}</span>
        </span>
      </span>

      <span class="badge__dome-shade" aria-hidden="true" />

      <span class="badge__lighting" aria-hidden="true">
        <span class="badge__specular badge__specular--top" />
        <span class="badge__specular badge__specular--bottom" />
      </span>

      <svg class="badge__text-layer" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <defs>
          <path
            :id="`${arcId}-top`"
            d="M 13.97 70.8 A 41.6 41.6 0 1 1 86.03 70.8"
            fill="none"
          />
          <path
            :id="`${arcId}-bottom`"
            d="M 12.04 70.19 A 43 43 0 0 0 87.96 70.19"
            fill="none"
          />
        </defs>
        <g class="badge__text-bg">
          <path class="badge__band badge__band--top" :d="topBandPath" />
          <path class="badge__band badge__band--bottom" :d="bottomBandPath" />
        </g>
        <text class="badge__inscription" :style="{ fontSize: `${inscriptionFontSize}px` }">
          <textPath :href="`#${arcId}-top`" startOffset="50%" text-anchor="middle">{{ inscriptionText }}</textPath>
        </text>
        <text class="badge__name" :style="{ fontSize: `${nameFontSize}px` }">
          <textPath :href="`#${arcId}-bottom`" startOffset="50%" text-anchor="middle">{{ displayName }}</textPath>
        </text>
      </svg>

      <span class="badge__rim" aria-hidden="true" />
      <span class="badge__bevel" aria-hidden="true" />
    </span>
  </a>
</template>

<style scoped>
.badge {
  position: absolute;
  top: 0;
  left: 0;
  display: block;
  border-radius: 50%;
  color: #fff;
  text-decoration: none;
  outline: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  -webkit-tap-highlight-color: transparent;
  cursor: pointer;
  transform-origin: center;
}

.badge--dragging {
  will-change: transform;
}

.badge__shell {
  --badge-shadow-rest:
    0 1px 2px rgba(0, 0, 0, 0.42),
    0 6px 12px -6px rgba(0, 0, 0, 0.46),
    0 18px 28px -14px rgba(0, 0, 0, 0.52);
  --badge-shadow-lifted:
    0 4px 6px -1px rgba(0, 0, 0, 0.32),
    0 16px 24px -4px rgba(0, 0, 0, 0.42),
    0 36px 52px -10px rgba(0, 0, 0, 0.56),
    0 68px 88px -24px rgba(0, 0, 0, 0.6),
    0 0 38px -10px rgba(95, 255, 224, 0.2);

  position: absolute;
  inset: 0;
  isolation: isolate;
  border-radius: 50%;
  box-shadow: var(--badge-shadow-rest);
  transform: rotate(0deg);
  transform-origin: 50% 50%;
  transition:
    transform 260ms var(--ease-out),
    box-shadow 220ms var(--ease-out);
}

:root[data-theme="light"] .badge__shell {
  --badge-shadow-rest:
    0 1px 2px rgba(50, 37, 18, 0.22),
    0 6px 12px -6px rgba(50, 37, 18, 0.26),
    0 18px 28px -14px rgba(50, 37, 18, 0.32);
  --badge-shadow-lifted:
    0 4px 6px -1px rgba(45, 33, 16, 0.18),
    0 16px 24px -4px rgba(45, 33, 16, 0.24),
    0 36px 50px -10px rgba(45, 33, 16, 0.32),
    0 64px 84px -24px rgba(45, 33, 16, 0.34);
}

.badge:focus-visible .badge__shell {
  box-shadow:
    0 0 0 3px var(--accent-1),
    var(--badge-shadow-rest);
}

@media (hover: hover) and (pointer: fine) {
  .badge:hover .badge__shell {
    transform: rotate(15deg);
  }
}

.badge--dragging .badge__shell {
  transform: scale(1.07) rotate(15deg);
  box-shadow: var(--badge-shadow-lifted);
  transition:
    transform 160ms var(--ease-out),
    box-shadow 220ms var(--ease-out);
}

/* 图标直接铺满整枚徽章，不叠加应用专属底色。 */
.badge__icon {
  position: absolute;
  inset: 0;
  z-index: 0;
  display: grid;
  place-items: center;
  overflow: hidden;
  border-radius: 50%;
}

.badge__icon--fallback {
  background: radial-gradient(circle at 34% 26%, #1b272d, #090d10 72%);
}

.badge__icon-img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center;
  pointer-events: none;
}

.badge__fallback {
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
}

.badge__emoji {
  font-size: 42px;
  line-height: 1;
  filter: drop-shadow(0 3px 6px rgba(0, 0, 0, 0.35));
}

.badge__initial {
  font-size: 34px;
  font-weight: 700;
  line-height: 1;
  color: rgba(255, 255, 255, 0.9);
  text-shadow: 0 2px 8px rgba(0, 0, 0, 0.4);
}

/* 凸面明暗：左上受光、右下压暗，保持中心图标清晰。 */
.badge__dome-shade {
  position: absolute;
  inset: 0;
  z-index: 1;
  border-radius: 50%;
  pointer-events: none;
  background:
    radial-gradient(84% 72% at 26% 17%, rgba(255, 255, 255, 0.17), transparent 54%),
    radial-gradient(96% 96% at 78% 88%, rgba(0, 0, 0, 0.38), transparent 64%);
}

/* 两段柔和高光模拟弧面反射，而非生硬的整圈描边。 */
.badge__lighting {
  position: absolute;
  inset: 0;
  z-index: 2;
  overflow: hidden;
  border-radius: 50%;
  pointer-events: none;
  mix-blend-mode: screen;
}

.badge__specular {
  position: absolute;
  display: block;
  border-radius: 50%;
  filter: blur(1.2px);
}

.badge__specular--top {
  top: 4%;
  left: 16%;
  width: 56%;
  height: 18%;
  opacity: 0.72;
  background: radial-gradient(
    ellipse at center,
    rgba(255, 255, 255, 0.76) 0%,
    rgba(255, 255, 255, 0.16) 48%,
    transparent 74%
  );
  transform: rotate(-26deg);
}

.badge__specular--bottom {
  right: 14%;
  bottom: 5%;
  width: 42%;
  height: 12%;
  opacity: 0.36;
  background: radial-gradient(
    ellipse at center,
    rgba(255, 255, 255, 0.4) 0%,
    transparent 72%
  );
  transform: rotate(-22deg);
}

.badge__text-layer {
  position: absolute;
  inset: 0;
  z-index: 3;
  width: 100%;
  height: 100%;
  overflow: visible;
  pointer-events: none;
}

.badge__band {
  fill: none;
  stroke-linecap: round;
}

.badge__band--top {
  stroke: rgba(6, 9, 12, 0.58);
  stroke-width: 8.4;
}

.badge__band--bottom {
  stroke: rgba(6, 9, 12, 0.68);
  stroke-width: 13.2;
}

.badge__inscription {
  fill: rgba(255, 255, 255, 0.88);
  font-family: var(--font-badge);
  font-weight: 600;
  letter-spacing: 0.04em;
  font-variant-ligatures: none;
}

.badge__name {
  fill: #fff;
  font-family: var(--font-badge);
  font-weight: 800;
  letter-spacing: 0.08em;
}

/* 细金属边缘：高光与暗部随圆周变化，形成轻微各向异性。 */
.badge__rim {
  position: absolute;
  inset: 0;
  z-index: 4;
  border-radius: 50%;
  pointer-events: none;
  background: conic-gradient(
    from 210deg,
    rgba(255, 255, 255, 0.12) 0deg,
    rgba(255, 255, 255, 0.7) 26deg,
    rgba(255, 255, 255, 0.08) 68deg,
    rgba(0, 0, 0, 0.36) 132deg,
    rgba(255, 255, 255, 0.08) 184deg,
    rgba(255, 255, 255, 0.46) 220deg,
    rgba(0, 0, 0, 0.32) 286deg,
    rgba(255, 255, 255, 0.1) 334deg,
    rgba(255, 255, 255, 0.12) 360deg
  );
  -webkit-mask-image: radial-gradient(
    farthest-side,
    transparent calc(100% - 3.2px),
    #000 calc(100% - 2.4px)
  );
  mask-image: radial-gradient(
    farthest-side,
    transparent calc(100% - 3.2px),
    #000 calc(100% - 2.4px)
  );
}

/* 位于图标之上的内倒角，提供真实可见的立体边缘。 */
.badge__bevel {
  position: absolute;
  inset: 0;
  z-index: 5;
  border-radius: 50%;
  pointer-events: none;
  box-shadow:
    inset 0 1.5px 1.5px rgba(255, 255, 255, 0.5),
    inset 1.5px 0 2px rgba(255, 255, 255, 0.18),
    inset 0 -2.5px 5px rgba(0, 0, 0, 0.52),
    inset -2px 0 4px rgba(0, 0, 0, 0.24),
    0 0 0 1px rgba(255, 255, 255, 0.22);
}

@media (prefers-reduced-motion: reduce) {
  .badge__shell {
    transition: none;
  }
}
</style>

