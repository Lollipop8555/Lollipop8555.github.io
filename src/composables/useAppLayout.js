import { computed, reactive, ref } from 'vue'
import { BADGE_SIZE, LAYOUT_VERSION, STORAGE_KEY } from '../data/canvas.js'
import { createInitialLayout, findFreeSlot } from '../utils/layout.js'
import { CircularZOrder } from '../utils/zOrder.js'

function toPoint(value) {
  if (!value || !Number.isFinite(value.x) || !Number.isFinite(value.y)) return null
  return { x: value.x, y: value.y }
}

function normalizeGrid(value) {
  if (!value) return null
  const columns = Math.floor(value.columns)
  if (
    !Number.isFinite(columns) ||
    columns < 1 ||
    !Number.isFinite(value.step) ||
    value.step <= 0 ||
    !Number.isFinite(value.originX) ||
    !Number.isFinite(value.originY)
  ) {
    return null
  }
  return {
    columns,
    step: value.step,
    originX: value.originX,
    originY: value.originY
  }
}

/**
 * 应用徽章的位置、层序与本地持久化。
 *
 * 首次访问或重置时，根据当前视口一次性生成居中网格并立即落库。
 * 此后的窗口变化不移动徽章；新增应用沿用原网格寻找空位并追加到本地数据。
 */
export function useAppLayout() {
  const positions = reactive({})
  const order = ref([])
  const grid = ref(null)
  const activeIds = ref([])

  let orderList = new CircularZOrder()
  let activeIdSet = new Set()

  const zIndexMap = computed(() => {
    const map = new Map()
    order.value.forEach((id, index) => map.set(id, index + 1))
    return map
  })

  const contentBounds = computed(() => {
    const points = activeIds.value.map((id) => positions[id]).filter(Boolean)
    if (!points.length) return null

    const extent = BADGE_SIZE / 2
    const xs = points.map((point) => point.x)
    const ys = points.map((point) => point.y)
    return {
      minX: Math.min(...xs) - extent,
      maxX: Math.max(...xs) + extent,
      minY: Math.min(...ys) - extent,
      maxY: Math.max(...ys) + extent
    }
  })

  function readStored() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) return null
      const parsed = JSON.parse(raw)
      if (
        !parsed ||
        parsed.version !== LAYOUT_VERSION ||
        typeof parsed.positions !== 'object' ||
        parsed.positions === null
      ) {
        return null
      }
      return parsed
    } catch {
      return null
    }
  }

  function persist() {
    if (typeof localStorage === 'undefined') return

    const snapshot = {}
    for (const id of activeIds.value) {
      const point = positions[id]
      if (point) snapshot[id] = { x: point.x, y: point.y }
    }

    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          version: LAYOUT_VERSION,
          grid: grid.value,
          positions: snapshot,
          order: order.value.filter((id) => activeIdSet.has(id))
        })
      )
    } catch {
      // 隐私模式或配额不足时保持内存布局可用
    }
  }

  function clearPositions() {
    for (const key of Object.keys(positions)) {
      delete positions[key]
    }
  }

  /**
   * 清除本地排列，按当前视口重新计算居中网格并落库。
   *
   * @param {{ id: string }[]} apps 应用列表
   * @param {{ width: number, height: number }} viewport 视口尺寸
   */
  function reset(apps, viewport) {
    activeIds.value = apps.map((app) => app.id)
    activeIdSet = new Set(activeIds.value)
    clearPositions()

    const layout = createInitialLayout(apps, viewport)
    grid.value = layout.grid
    for (const [id, point] of Object.entries(layout.positions)) {
      positions[id] = point
    }

    orderList = new CircularZOrder(layout.order)
    order.value = orderList.toArray()

    try {
      localStorage.removeItem(STORAGE_KEY)
    } catch {
      // 忽略无法清理本地存储的环境
    }
    persist()
  }

  /**
   * 初始化本地布局，并为后续新增的应用补齐位置与层序。
   *
   * @param {{ id: string }[]} apps 应用列表
   * @param {{ width: number, height: number }} viewport 视口尺寸
   */
  function initialize(apps, viewport) {
    activeIds.value = apps.map((app) => app.id)
    activeIdSet = new Set(activeIds.value)

    const stored = readStored()
    if (!stored) {
      reset(apps, viewport)
      return
    }

    const restored = {}
    for (const id of activeIds.value) {
      const point = toPoint(stored.positions[id])
      if (point) restored[id] = point
    }

    if (!Object.keys(restored).length) {
      reset(apps, viewport)
      return
    }

    clearPositions()
    for (const [id, point] of Object.entries(restored)) {
      positions[id] = point
    }

    let changed = Object.keys(stored.positions).length !== Object.keys(restored).length
    const storedGrid = normalizeGrid(stored.grid)
    if (storedGrid) {
      grid.value = storedGrid
    } else {
      grid.value = createInitialLayout(apps, viewport).grid
      changed = true
    }

    for (const id of activeIds.value) {
      if (positions[id]) continue
      positions[id] = findFreeSlot(grid.value, positions)
      changed = true
    }

    const storedOrder = Array.isArray(stored.order) ? stored.order : []
    const ordered = []
    const seen = new Set()

    for (const id of storedOrder) {
      if (activeIdSet.has(id) && !seen.has(id)) {
        ordered.push(id)
        seen.add(id)
      }
    }
    for (const id of activeIds.value) {
      if (!seen.has(id)) {
        ordered.push(id)
        seen.add(id)
        changed = true
      }
    }

    if (storedOrder.length !== ordered.length) changed = true

    orderList = new CircularZOrder(ordered)
    order.value = orderList.toArray()

    if (changed) persist()
  }

  /**
   * 将某个应用提升到最高层，并立即持久化层序。
   *
   * @param {string} id 应用标识
   */
  function touchApp(id) {
    if (!activeIdSet.has(id)) return
    orderList.touch(id)
    order.value = orderList.toArray()
    persist()
  }

  /**
   * 更新拖动中的徽章位置；拖动结束时由调用方提交落库。
   *
   * @param {string} id 应用标识
   * @param {number} x 世界坐标横坐标
   * @param {number} y 世界坐标纵坐标
   */
  function moveApp(id, x, y) {
    positions[id] = { x, y }
  }

  function commitPositions() {
    persist()
  }

  function getPosition(id) {
    return positions[id] || null
  }

  return {
    positions,
    order,
    zIndexMap,
    contentBounds,
    initialize,
    reset,
    touchApp,
    moveApp,
    commitPositions,
    getPosition
  }
}

