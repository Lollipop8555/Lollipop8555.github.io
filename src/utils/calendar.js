const DAY_MS = 24 * 60 * 60 * 1000

function pad(value) {
  return String(value).padStart(2, '0')
}

function dateKey(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/**
 * 计算 ISO 8601 周数。
 *
 * @param {Date} date 任意本地日期
 * @returns {number}
 */
export function isoWeekNumber(date) {
  const utc = new Date(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
  )
  const day = utc.getUTCDay() || 7
  utc.setUTCDate(utc.getUTCDate() + 4 - day)
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1))
  return Math.ceil(((utc - yearStart) / DAY_MS + 1) / 7)
}

/**
 * 切换月份。
 *
 * @param {number} year 年份
 * @param {number} month 月份（1-12）
 * @param {number} delta 相对偏移
 * @returns {{ year: number, month: number }}
 */
export function shiftMonth(year, month, delta) {
  const date = new Date(year, month - 1 + delta, 1, 12)
  return { year: date.getFullYear(), month: date.getMonth() + 1 }
}

/**
 * 生成固定 6 周的月历数据。
 *
 * 每周从周日开始，行首附该周周一的 ISO 周数，月末不足处以相邻月份补齐。
 *
 * @param {number} year 年份
 * @param {number} month 月份（1-12）
 * @returns {{
 *   year: number,
 *   month: number,
 *   title: string,
 *   weeks: { weekNumber: number, days: {
 *     key: string,
 *     date: Date,
 *     day: number,
 *     inMonth: boolean,
 *     isToday: boolean,
 *     label: string
 *   }[] }[]
 * }}
 */
export function buildMonthCalendar(year, month) {
  const first = new Date(year, month - 1, 1, 12)
  const start = new Date(year, month - 1, 1 - first.getDay(), 12)
  const today = new Date()
  const todayKey = dateKey(today)
  const weeks = []

  for (let row = 0; row < 6; row += 1) {
    const days = []
    for (let column = 0; column < 7; column += 1) {
      const date = new Date(
        start.getFullYear(),
        start.getMonth(),
        start.getDate() + row * 7 + column,
        12
      )
      const key = dateKey(date)
      days.push({
        key,
        date,
        day: date.getDate(),
        inMonth: date.getFullYear() === year && date.getMonth() === month - 1,
        isToday: key === todayKey,
        label: `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`
      })
    }

    const weekMonday = new Date(
      start.getFullYear(),
      start.getMonth(),
      start.getDate() + row * 7 + 1,
      12
    )
    weeks.push({
      weekNumber: isoWeekNumber(weekMonday),
      days
    })
  }

  return {
    year,
    month,
    title: `${year}年${month}月`,
    weeks
  }
}

