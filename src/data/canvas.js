/**
 * 画布与徽章共享常量。
 *
 * 这里以像素为单位的尺寸均属于世界坐标，不随视口缩放而变化。
 */
export const BADGE_SIZE = 112
export const GRID_STEP = 148

export const MIN_SCALE = 0.06
export const MAX_SCALE = 3.2
export const OVERVIEW_MAX_SCALE = 1.12

/** 徽章提起所需的长按时长（毫秒） */
export const HOLD_MS = 380
/** 判定为移动而非点击的最小位移（屏幕像素） */
export const DRAG_SLOP = 7

export const STORAGE_KEY = 'lollipop-canvas-layout'
export const LAYOUT_VERSION = 1

/** 概览与默认网格为角落控件预留的安全边距 */
export const FIT_INSETS = Object.freeze({
  top: 86,
  right: 28,
  bottom: 34,
  left: 28
})

