import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

/**
 * 桌面状态栏与空桌面共用的本地时间。
 */
export function useClock() {
  const now = ref(new Date())
  let timer = 0

  function tick() {
    now.value = new Date()
  }

  onMounted(() => {
    tick()
    timer = window.setInterval(tick, 1000)
  })

  onBeforeUnmount(() => {
    if (timer) clearInterval(timer)
  })

  const time = computed(() => {
    const value = now.value
    const hours = String(value.getHours()).padStart(2, '0')
    const minutes = String(value.getMinutes()).padStart(2, '0')
    return `${hours}:${minutes}`
  })

  const date = computed(() => {
    const value = now.value
    return `${value.getMonth() + 1}月${value.getDate()}日 ${WEEKDAYS[value.getDay()]}`
  })

  return { now, time, date }
}

