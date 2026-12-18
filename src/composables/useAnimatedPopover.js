import { onBeforeUnmount } from 'vue'

const CLOSE_DELAY = 240

/**
 * 为原生 Popover 提供可中断的进入/退出动画。
 *
 * 原生 `popover` 关闭时会立即切换为 display:none；若只依赖 CSS
 * allow-discrete，在部分浏览器中看不到退出动画。这里由 JS 先移除
 * 可见类播放位移与透明度过渡，待动画结束后再调用 `hidePopover()`。
 */
export function useAnimatedPopover() {
  let closeTimer = 0

  const reduced =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches

  function clearTimer() {
    if (!closeTimer) return
    clearTimeout(closeTimer)
    closeTimer = 0
  }

  function show(element) {
    if (!element) return
    clearTimer()

    const alreadyOpen = element.matches(':popover-open')
    if (!alreadyOpen && typeof element.showPopover === 'function') {
      element.showPopover()
    }

    // 强制浏览器先计算隐藏起始态，再切到可见态以触发过渡。
    void element.offsetWidth
    element.classList.add('is-visible')
  }

  function close(element, immediate = false) {
    if (!element) return
    clearTimer()
    element.classList.remove('is-visible')

    const hide = () => {
      if (!element.matches(':popover-open')) return
      if (typeof element.hidePopover === 'function') element.hidePopover()
    }

    if (immediate || reduced) {
      hide()
      return
    }

    closeTimer = window.setTimeout(() => {
      closeTimer = 0
      hide()
    }, CLOSE_DELAY)
  }

  function hideImmediately(element) {
    clearTimer()
    if (!element) return
    element.classList.remove('is-visible')
    if (element.matches(':popover-open') && typeof element.hidePopover === 'function') {
      element.hidePopover()
    }
  }

  onBeforeUnmount(clearTimer)

  return { show, close, hideImmediately }
}

