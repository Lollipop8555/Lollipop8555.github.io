import { computed, ref } from 'vue'
import { MAX_SCALE, MIN_SCALE, OVERVIEW_MAX_SCALE } from '../data/canvas.js'
import { getViewInsets } from '../utils/layout.js'

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

function readSafeArea() {
  if (typeof document === 'undefined' || typeof getComputedStyle !== 'function') {
    return {}
  }

  const style = getComputedStyle(document.documentElement)
  const read = (name) => {
    const value = Number.parseFloat(style.getPropertyValue(name))
    return Number.isFinite(value) ? value : 0
  }

  return {
    top: read('--safe-top'),
    right: read('--safe-right'),
    bottom: read('--safe-bottom'),
    left: read('--safe-left')
  }
}

/**
 * 无边画布的视口状态。
 *
 * 世界原点位于视口中心，平移量以屏幕像素表示：
 *   screen = viewportCenter + pan + world * scale
 */
export function useCanvasViewport() {
  const scale = ref(1)
  const panX = ref(0)
  const panY = ref(0)

  function viewportCenter() {
    return {
      x: window.innerWidth / 2,
      y: window.innerHeight / 2
    }
  }

  function screenToWorld(clientX, clientY) {
    const center = viewportCenter()
    return {
      x: (clientX - center.x - panX.value) / scale.value,
      y: (clientY - center.y - panY.value) / scale.value
    }
  }

  /**
   * 以屏幕上某个锚点为中心缩放，保证锚点下的世界坐标不动。
   *
   * @param {number} clientX 锚点横坐标
   * @param {number} clientY 锚点纵坐标
   * @param {number} nextScale 目标缩放倍率
   */
  function zoomAt(clientX, clientY, nextScale) {
    const target = clamp(nextScale, MIN_SCALE, MAX_SCALE)
    if (target === scale.value) return

    const anchor = screenToWorld(clientX, clientY)
    const center = viewportCenter()

    scale.value = target
    panX.value = clientX - center.x - anchor.x * target
    panY.value = clientY - center.y - anchor.y * target
  }

  function setPan(x, y) {
    panX.value = x
    panY.value = y
  }

  function resetView() {
    scale.value = 1
    panX.value = 0
    panY.value = 0
  }

  /**
   * 将一组世界坐标边界缩放为视口内的概览状态。
   *
   * @param {{ minX: number, maxX: number, minY: number, maxY: number } | null} bounds 世界坐标边界
   */
  function fitBounds(bounds) {
    if (!bounds) {
      resetView()
      return
    }

    const width = window.innerWidth
    const height = window.innerHeight
    const insets = getViewInsets(width, readSafeArea())
    const usableWidth = Math.max(width - insets.left - insets.right, 80)
    const usableHeight = Math.max(height - insets.top - insets.bottom, 80)
    const contentWidth = Math.max(bounds.maxX - bounds.minX, 1)
    const contentHeight = Math.max(bounds.maxY - bounds.minY, 1)
    const fit = clamp(
      Math.min(usableWidth / contentWidth, usableHeight / contentHeight),
      MIN_SCALE,
      OVERVIEW_MAX_SCALE
    )

    const worldCenterX = (bounds.minX + bounds.maxX) / 2
    const worldCenterY = (bounds.minY + bounds.maxY) / 2
    const targetScreenX = insets.left + usableWidth / 2
    const targetScreenY = insets.top + usableHeight / 2

    scale.value = fit
    panX.value = targetScreenX - width / 2 - worldCenterX * fit
    panY.value = targetScreenY - height / 2 - worldCenterY * fit
  }

  const worldStyle = computed(() => ({
    transform: `translate3d(${panX.value}px, ${panY.value}px, 0) scale(${scale.value})`
  }))

  return {
    scale,
    panX,
    panY,
    worldStyle,
    screenToWorld,
    zoomAt,
    setPan,
    fitBounds,
    resetView
  }
}

