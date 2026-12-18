import { BADGE_SIZE, FIT_INSETS, GRID_STEP } from '../data/canvas.js'

const COLLISION_MARGIN = 12

/**
 * 根据视口宽度计算概览与默认布局使用的安全边距。
 *
 * @param {number} width 视口宽度
 * @param {{ top?: number, right?: number, bottom?: number, left?: number }} safeArea 安全区增量
 * @returns {{ top: number, right: number, bottom: number, left: number }}
 */
export function getViewInsets(width, safeArea = {}) {
  const side = width < 520 ? 16 : FIT_INSETS.left
  return {
    top: FIT_INSETS.top + (safeArea.top || 0),
    right: side + (safeArea.right || 0),
    bottom: FIT_INSETS.bottom + (safeArea.bottom || 0),
    left: side + (safeArea.left || 0)
  }
}

/**
 * 选择使默认网格在视口内占据最大面积、且空位最少的列数。
 *
 * @param {number} count 徽章数量
 * @param {number} width 视口宽度
 * @param {number} height 视口高度
 * @returns {number}
 */
export function chooseColumns(count, width, height) {
  if (count <= 1) return 1
  if (!width || !height) return Math.max(1, Math.ceil(Math.sqrt(count)))

  const insets = getViewInsets(width)
  const usableWidth = Math.max(width - insets.left - insets.right, 120)
  const usableHeight = Math.max(height - insets.top - insets.bottom, 120)

  let columns = 1
  let bestScore = -Infinity

  for (let candidate = 1; candidate <= count; candidate += 1) {
    const rows = Math.ceil(count / candidate)
    const gridWidth = (candidate - 1) * GRID_STEP + BADGE_SIZE
    const gridHeight = (rows - 1) * GRID_STEP + BADGE_SIZE
    const fit = Math.min(usableWidth / gridWidth, usableHeight / gridHeight)
    const emptyRatio = (candidate * rows - count) / (candidate * rows)
    const score = fit * (1 - emptyRatio * 0.18)

    if (score > bestScore + 1e-9) {
      bestScore = score
      columns = candidate
    }
  }

  return columns
}

/**
 * 生成首次访问或重置布局时使用的居中网格。
 *
 * @param {{ id: string }[]} apps 应用列表
 * @param {{ width: number, height: number }} viewport 视口尺寸
 * @returns {{
 *   grid: { columns: number, step: number, originX: number, originY: number } | null,
 *   positions: Record<string, { x: number, y: number }>,
 *   order: string[]
 * }}
 */
export function createInitialLayout(apps, viewport) {
  if (!apps.length) {
    return { grid: null, positions: {}, order: [] }
  }

  const columns = chooseColumns(apps.length, viewport.width, viewport.height)
  const rows = Math.ceil(apps.length / columns)
  const originX = -((columns - 1) * GRID_STEP) / 2
  const originY = -((rows - 1) * GRID_STEP) / 2
  const positions = {}

  apps.forEach((app, index) => {
    positions[app.id] = {
      x: originX + (index % columns) * GRID_STEP,
      y: originY + Math.floor(index / columns) * GRID_STEP
    }
  })

  return {
    grid: { columns, step: GRID_STEP, originX, originY },
    positions,
    order: apps.map((app) => app.id)
  }
}

function overlaps(a, b) {
  return (
    Math.abs(a.x - b.x) < BADGE_SIZE + COLLISION_MARGIN &&
    Math.abs(a.y - b.y) < BADGE_SIZE + COLLISION_MARGIN
  )
}

/**
 * 为后续新增的应用寻找一个不与其他徽章重叠的网格位置。
 *
 * 优先沿用原网格的行列；网格内找不到空位时，把新徽章追加在现有布局右侧。
 *
 * @param {{ columns: number, step: number, originX: number, originY: number }} grid 原网格参数
 * @param {Record<string, { x: number, y: number }>} occupied 已占用的位置
 * @returns {{ x: number, y: number }}
 */
export function findFreeSlot(grid, occupied) {
  const points = Object.values(occupied)
  const columns = Math.max(1, Math.floor(grid?.columns) || 1)
  const step = grid?.step > 0 ? grid.step : GRID_STEP
  const originX = Number.isFinite(grid?.originX) ? grid.originX : 0
  const originY = Number.isFinite(grid?.originY) ? grid.originY : 0
  const maxRows = Math.max(8, points.length * 2 + 4)

  for (let row = 0; row < maxRows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const candidate = {
        x: originX + column * step,
        y: originY + row * step
      }
      if (!points.some((point) => overlaps(candidate, point))) {
        return candidate
      }
    }
  }

  if (!points.length) return { x: 0, y: 0 }
  return {
    x: Math.max(...points.map((point) => point.x)) + step,
    y: Math.min(...points.map((point) => point.y))
  }
}

