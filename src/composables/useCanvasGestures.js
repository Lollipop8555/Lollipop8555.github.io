import { onBeforeUnmount, onMounted, ref } from 'vue'
import { DRAG_SLOP, HOLD_MS, MAX_SCALE, MIN_SCALE } from '../data/canvas.js'

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

/**
 * 画布与徽章的统一指针手势管理。
 *
 * 手势互斥规则：
 *   - 空白处单指按下立即平移画布；
 *   - 徽章上长按超过 HOLD_MS 后提起并拖动，未达到时长前移动则转为平移画布；
 *   - 第二根手指落下时取消其他手势，切换为以双指中点为锚点的缩放；
 *   - 任何拖动或缩放结束后抑制随后一次点击，避免误开应用链接。
 *
 * @param {object} options 手势依赖
 */
export function useCanvasGestures(options) {
  const {
    stageRef,
    scale,
    panX,
    panY,
    screenToWorld,
    zoomAt,
    setPan,
    moveApp,
    touchApp,
    commitPositions,
    getPosition
  } = options

  const mode = ref('idle')
  const activeBadgeId = ref(null)

  const pointers = new Map()
  let holdTimer = 0
  let frame = 0
  let gesture = null
  let suppressClick = false

  function cancelFrame() {
    if (!frame) return
    cancelAnimationFrame(frame)
    frame = 0
  }

  function clearHold() {
    if (!holdTimer) return
    clearTimeout(holdTimer)
    holdTimer = 0
  }

  function trackedPair() {
    const list = [...pointers.values()]
    return [list[0], list[1]]
  }

  function endActiveDrag() {
    if (mode.value !== 'badge' || !gesture) return
    cancelFrame()
    flush()
    commitPositions()
  }

  function startPinch() {
    const [first, second] = trackedPair()
    if (!first || !second) return

    const midX = (first.x + second.x) / 2
    const midY = (first.y + second.y) / 2

    gesture = {
      startDistance: Math.max(Math.hypot(first.x - second.x, first.y - second.y), 1),
      startScale: scale.value,
      anchor: screenToWorld(midX, midY)
    }
    mode.value = 'pinch'
  }

  function activateHold() {
    clearHold()
    if (mode.value !== 'pending' || !gesture?.badgeId) return

    const pointer = pointers.get(gesture.pointerId)
    if (!pointer) return

    const position = getPosition(gesture.badgeId) || { x: 0, y: 0 }
    const badgeId = gesture.badgeId

    activeBadgeId.value = badgeId
    mode.value = 'badge'
    gesture = {
      badgeId,
      pointerId: gesture.pointerId,
      startWorld: screenToWorld(pointer.x, pointer.y),
      startX: position.x,
      startY: position.y,
      moved: false
    }

    touchApp(badgeId)
    suppressClick = true
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(8)
    }
    scheduleFlush()
  }

  function flush() {
    frame = 0

    if (mode.value === 'pan' && gesture) {
      const pointer = pointers.get(gesture.pointerId)
      if (!pointer) return
      const dx = pointer.x - gesture.startX
      const dy = pointer.y - gesture.startY
      if (Math.hypot(dx, dy) > 1) gesture.moved = true
      setPan(gesture.startPanX + dx, gesture.startPanY + dy)
      return
    }

    if (mode.value === 'badge' && gesture) {
      const pointer = pointers.get(gesture.pointerId)
      if (!pointer) return
      const world = screenToWorld(pointer.x, pointer.y)
      const nextX = gesture.startX + (world.x - gesture.startWorld.x)
      const nextY = gesture.startY + (world.y - gesture.startWorld.y)
      if (Math.hypot(nextX - gesture.startX, nextY - gesture.startY) > 1.5) {
        gesture.moved = true
      }
      moveApp(gesture.badgeId, nextX, nextY)
      return
    }

    if (mode.value === 'pinch' && gesture) {
      const [first, second] = trackedPair()
      if (!first || !second) return

      const midX = (first.x + second.x) / 2
      const midY = (first.y + second.y) / 2
      const distance = Math.max(Math.hypot(first.x - second.x, first.y - second.y), 1)
      const nextScale = clamp(
        gesture.startScale * (distance / gesture.startDistance),
        MIN_SCALE,
        MAX_SCALE
      )

      scale.value = nextScale
      panX.value = midX - window.innerWidth / 2 - gesture.anchor.x * nextScale
      panY.value = midY - window.innerHeight / 2 - gesture.anchor.y * nextScale
    }
  }

  function scheduleFlush() {
    if (frame) return
    frame = requestAnimationFrame(flush)
  }

  function onPointerDown(event) {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    if (event.target?.closest?.('[data-ui-layer]')) return
    if (pointers.size >= 2) return

    suppressClick = false
    const point = { x: event.clientX, y: event.clientY }
    pointers.set(event.pointerId, point)

    if (pointers.size >= 2) {
      clearHold()
      endActiveDrag()
      activeBadgeId.value = null
      suppressClick = true
      startPinch()
      return
    }

    const badgeEl = event.target?.closest?.('[data-app-id]')
    if (badgeEl) {
      mode.value = 'pending'
      gesture = {
        badgeId: badgeEl.dataset.appId,
        pointerId: event.pointerId,
        startX: point.x,
        startY: point.y,
        startPanX: panX.value,
        startPanY: panY.value
      }
      clearHold()
      holdTimer = window.setTimeout(activateHold, HOLD_MS)
      return
    }

    mode.value = 'pan'
    gesture = {
      pointerId: event.pointerId,
      startX: point.x,
      startY: point.y,
      startPanX: panX.value,
      startPanY: panY.value,
      moved: false
    }
  }

  function onPointerMove(event) {
    const point = pointers.get(event.pointerId)
    if (!point) return

    point.x = event.clientX
    point.y = event.clientY

    if (mode.value === 'pending' && gesture?.pointerId === event.pointerId) {
      const dx = point.x - gesture.startX
      const dy = point.y - gesture.startY
      if (Math.hypot(dx, dy) > DRAG_SLOP) {
        clearHold()
        suppressClick = true
        mode.value = 'pan'
        gesture = {
          pointerId: event.pointerId,
          startX: gesture.startX,
          startY: gesture.startY,
          startPanX: gesture.startPanX,
          startPanY: gesture.startPanY,
          moved: true
        }
        scheduleFlush()
      }
      return
    }

    if (mode.value === 'pan' || mode.value === 'badge' || mode.value === 'pinch') {
      scheduleFlush()
    }
  }

  function onPointerEnd(event) {
    if (!pointers.has(event.pointerId)) return

    const cancelled = event.type === 'pointercancel'
    const point = pointers.get(event.pointerId)
    if (point) {
      point.x = event.clientX
      point.y = event.clientY
    }

    if (mode.value === 'pending') {
      if (gesture?.pointerId === event.pointerId) {
        clearHold()
        mode.value = 'idle'
        gesture = null
        if (cancelled) suppressClick = true
      }
      pointers.delete(event.pointerId)
      return
    }

    if (mode.value === 'pan') {
      if (gesture?.pointerId === event.pointerId) {
        cancelFrame()
        flush()
        mode.value = 'idle'
        gesture = null
      }
      pointers.delete(event.pointerId)
      return
    }

    if (mode.value === 'badge') {
      if (gesture?.pointerId === event.pointerId) {
        endActiveDrag()
        activeBadgeId.value = null
        mode.value = 'idle'
        gesture = null
        suppressClick = true
      }
      pointers.delete(event.pointerId)
      return
    }

    if (mode.value === 'pinch') {
      pointers.delete(event.pointerId)
      if (pointers.size < 2) {
        mode.value = 'idle'
        gesture = null
        activeBadgeId.value = null
        suppressClick = true
      }
      return
    }

    pointers.delete(event.pointerId)
  }

  function onStageClick(event) {
    if (!suppressClick) return
    event.preventDefault()
    event.stopPropagation()
    suppressClick = false
  }

  function onWheel(event) {
    if (mode.value === 'badge' || mode.value === 'pinch') return
    event.preventDefault()

    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1
    const exponent = clamp(-event.deltaY * unit * 0.0015, -1.2, 1.2)
    zoomAt(event.clientX, event.clientY, scale.value * Math.exp(exponent))
  }

  function cancelAll() {
    clearHold()
    cancelFrame()
    if (mode.value === 'badge') commitPositions()
    pointers.clear()
    mode.value = 'idle'
    activeBadgeId.value = null
    gesture = null
    suppressClick = true
  }

  function onVisibilityChange() {
    if (document.visibilityState === 'hidden') cancelAll()
  }

  onMounted(() => {
    const stage = stageRef.value
    if (stage) {
      stage.addEventListener('wheel', onWheel, { passive: false })
    }
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('pointerup', onPointerEnd)
    window.addEventListener('pointercancel', onPointerEnd)
    window.addEventListener('blur', cancelAll)
    document.addEventListener('visibilitychange', onVisibilityChange)
  })

  onBeforeUnmount(() => {
    clearHold()
    cancelFrame()
    const stage = stageRef.value
    if (stage) {
      stage.removeEventListener('wheel', onWheel)
    }
    window.removeEventListener('pointermove', onPointerMove)
    window.removeEventListener('pointerup', onPointerEnd)
    window.removeEventListener('pointercancel', onPointerEnd)
    window.removeEventListener('blur', cancelAll)
    document.removeEventListener('visibilitychange', onVisibilityChange)
  })

  return {
    mode,
    activeBadgeId,
    onPointerDown,
    onStageClick
  }
}

