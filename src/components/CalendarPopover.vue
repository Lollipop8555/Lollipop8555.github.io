<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import { buildMonthCalendar, shiftMonth } from '../utils/calendar.js'

const WEEKDAY_LABELS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

const WEEKDAY_DOTS = [
  [0],
  [1],
  [2],
  [1, 2],
  [2, 2],
  [2, 3],
  [3, 3]
]

const props = defineProps({
  anchorLeft: { type: Number, default: 0 },
  anchorTop: { type: Number, default: 0 }
})

const current = new Date()
const rootRef = ref(null)
const cursor = ref({
  year: current.getFullYear(),
  month: current.getMonth() + 1
})

const calendar = computed(() =>
  buildMonthCalendar(cursor.value.year, cursor.value.month)
)

const anchorStyle = computed(() => ({
  left: `${props.anchorLeft}px`,
  top: `${props.anchorTop}px`
}))

let closeTimer = 0

const reduced =
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

function clearTimer() {
  if (!closeTimer) return
  clearTimeout(closeTimer)
  closeTimer = 0
}

function show() {
  const node = rootRef.value
  if (!node) return
  clearTimer()
  if (!node.matches(':popover-open') && typeof node.showPopover === 'function') {
    node.showPopover()
  }
  void node.offsetWidth
  node.classList.add('is-visible')
}

function close(immediate = false) {
  const node = rootRef.value
  if (!node) return
  clearTimer()
  node.classList.remove('is-visible')

  const hide = () => {
    if (node.matches(':popover-open') && typeof node.hidePopover === 'function') {
      node.hidePopover()
    }
  }

  if (immediate || reduced) {
    hide()
    return
  }

  closeTimer = window.setTimeout(() => {
    closeTimer = 0
    hide()
  }, 240)
}

function contains(node) {
  return Boolean(rootRef.value?.contains(node))
}

onBeforeUnmount(() => {
  clearTimer()
  const node = rootRef.value
  if (node?.matches(':popover-open') && typeof node.hidePopover === 'function') {
    node.hidePopover()
  }
})

defineExpose({ show, close, contains })

function goMonth(delta) {
  cursor.value = shiftMonth(cursor.value.year, cursor.value.month, delta)
}

const DOT_PITCH = 3.2
const DOT_RADIUS = 1.25

/**
 * 将圆点按行居中排布在 20×10 的图标视图内。
 *
 * 每行数量为 1、2 或 3，行数最多 2；返回每行圆心坐标。
 *
 * @param {number[]} rows 每行圆点数量
 * @returns {{ cx: number, cy: number }[]}
 */
function dotCoords(rows) {
  const coords = []
  const rowGap = 4.2
  const firstY = 5 - ((rows.length - 1) * rowGap) / 2
  rows.forEach((count, rowIndex) => {
    const firstX = 10 - ((count - 1) * DOT_PITCH) / 2
    for (let column = 0; column < count; column += 1) {
      coords.push({
        cx: firstX + column * DOT_PITCH,
        cy: firstY + rowIndex * rowGap
      })
    }
  })
  return coords
}
</script>

<template>
  <section
    ref="rootRef"
    class="calendar"
    role="dialog"
    aria-label="日历"
    id="lollipop-calendar"
    popover="manual"
    tabindex="-1"
    :style="anchorStyle"
  >
    <span class="calendar__watermark" aria-hidden="true">{{ calendar.month }}</span>

    <header class="calendar__header">
      <button
        class="calendar__nav"
        type="button"
        aria-label="上个月"
        @click="goMonth(-1)"
      >
        <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M9.5 3.5 5 8l4.5 4.5" />
        </svg>
      </button>

      <div class="calendar__title" aria-live="polite">{{ calendar.title }}</div>

      <button
        class="calendar__nav"
        type="button"
        aria-label="下个月"
        @click="goMonth(1)"
      >
        <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M6.5 3.5 11 8l-4.5 4.5" />
        </svg>
      </button>
    </header>

    <div class="calendar__grid" role="grid" :aria-label="`${calendar.title}日历`">
      <div class="calendar__row calendar__row--head" role="row">
        <span class="calendar__week-no calendar__week-no--head" role="columnheader" aria-label="周数" />
        <span
          v-for="(label, index) in WEEKDAY_LABELS"
          :key="label"
          class="calendar__weekday"
          role="columnheader"
          :aria-label="label"
          :title="label"
        >
          <svg viewBox="0 0 20 10" width="20" height="10" aria-hidden="true">
            <circle
              v-if="index === 0"
              cx="10"
              cy="5"
              r="2.4"
              fill="none"
              stroke="currentColor"
              stroke-width="1.25"
            />
            <template v-else>
              <circle
                v-for="(coord, dotIndex) in dotCoords(WEEKDAY_DOTS[index])"
                :key="dotIndex"
                :cx="coord.cx"
                :cy="coord.cy"
                :r="DOT_RADIUS"
                fill="currentColor"
              />
            </template>
          </svg>
        </span>
      </div>

      <div
        v-for="week in calendar.weeks"
        :key="week.days[0].key"
        class="calendar__row"
        role="row"
      >
        <span
          class="calendar__week-no"
          role="rowheader"
          :title="`第 ${week.weekNumber} 周`"
        >
          {{ week.weekNumber }}
        </span>

        <span
          v-for="day in week.days"
          :key="day.key"
          class="calendar__day"
          :class="{
            'calendar__day--outside': !day.inMonth,
            'calendar__day--today': day.isToday
          }"
          role="gridcell"
          :aria-label="day.label"
          :aria-current="day.isToday ? 'date' : undefined"
        >
          <span class="calendar__day-num">{{ day.day }}</span>
        </span>
      </div>
    </div>
  </section>
</template>

<style scoped>
.calendar {
  inset: auto;
  margin: 0;
  width: 286px;
  max-width: calc(100vw - 20px);
  padding: 10px 10px 9px;
  border: 1px solid var(--border-strong);
  border-radius: 18px;
  background: var(--calendar-bg);
  box-shadow: var(--shadow-calendar);
  color: var(--text-primary);
  font-family: var(--font-sans);
  user-select: none;
  position: fixed;
  overflow: hidden;
  font-size: 12px;
  color: var(--text-primary);
  opacity: 0;
  transform: translateY(-14px);
  transition:
    opacity 180ms var(--ease-out),
    transform 220ms var(--ease-out);
}

.calendar.is-visible {
  opacity: 1;
  transform: translateY(0);
}

.calendar__watermark {
  /* 设计特征：水印刻意偏右下角，与月历网格形成不对称平衡。 */
  position: absolute;
  right: 2px;
  bottom: -18px;
  z-index: 0;
  font-family: var(--font-brand);
  font-size: 132px;
  font-weight: 800;
  line-height: 1;
  letter-spacing: -0.03em;
  color: var(--calendar-watermark);
  pointer-events: none;
  user-select: none;
}

.calendar__header,
.calendar__grid {
  position: relative;
  z-index: 1;
}

.calendar__header {
  display: grid;
  grid-template-columns: 28px 1fr 28px;
  align-items: center;
  height: 30px;
  margin-bottom: 5px;
}

.calendar__nav {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border-radius: 50%;
  color: var(--text-secondary);
  opacity: 0.55;
  transition:
    opacity var(--dur-fast) var(--ease-out),
    color var(--dur-fast) var(--ease-out),
    background-color var(--dur-fast) var(--ease-out);
}

.calendar__nav:hover {
  background: var(--bg-hover);
  color: var(--text-primary);
  opacity: 0.95;
}

.calendar__nav:active {
  opacity: 0.7;
}

.calendar__nav:focus-visible {
  outline: none;
  opacity: 1;
  box-shadow: var(--focus-ring);
}

.calendar__title {
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.01em;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.calendar__grid {
  display: flex;
  flex-direction: column;
}

.calendar__row {
  display: grid;
  grid-template-columns: 26px repeat(7, minmax(0, 1fr));
  align-items: center;
  min-height: 29px;
}

.calendar__row--head {
  min-height: 24px;
  margin-bottom: 2px;
}

.calendar__row--head .calendar__weekday {
  min-height: 10px;
  overflow: visible;
}

.calendar__week-no {
  color: var(--text-tertiary);
  font-size: 10px;
  line-height: 1;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.calendar__week-no--head {
  visibility: hidden;
}

.calendar__week-no--head {
  color: var(--text-secondary);
  opacity: 0.62;
  letter-spacing: 0.02em;
}

.calendar__weekday {
  display: grid;
  place-items: center;
  color: var(--text-secondary);
  opacity: 0.78;
}

.calendar__weekday svg {
  display: block;
  width: 20px;
  height: 11px;
  overflow: visible;
}

.calendar__day {
  display: grid;
  place-items: center;
  height: 28px;
}

.calendar__day-num {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  color: var(--text-primary);
  font-size: 12px;
  font-weight: 450;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  transition:
    color var(--dur-fast) var(--ease-out),
    background-color var(--dur-fast) var(--ease-out);
}

.calendar__day--outside .calendar__day-num {
  opacity: 0.28;
}

.calendar__day--today .calendar__day-num {
  background: var(--accent-1);
  box-shadow: 0 2px 8px -4px var(--accent-1);
  color: var(--accent-contrast);
  font-weight: 700;
  opacity: 1;
}

@media (prefers-reduced-motion: reduce) {
  .calendar__nav,
  .calendar__day-num {
    transition: none;
  }

  .calendar {
    transition: none;
  }
}
</style>

