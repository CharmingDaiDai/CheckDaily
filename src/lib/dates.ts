/** Parse a yyyy-MM-dd string as local date (avoids UTC midnight interpretation) */
function parseLocalDate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** Build an inclusive yyyy-MM-dd date list between start and end using local dates. */
export function getDateRangeDays(start: string, end: string): string[] {
  const result: string[] = []
  const cursor = parseLocalDate(start)
  const endDate = parseLocalDate(end)
  while (cursor <= endDate) {
    result.push(formatDate(cursor))
    cursor.setDate(cursor.getDate() + 1)
  }
  return result
}

export function formatDate(date: Date | string, fmt = 'yyyy-MM-dd') {
  const d = typeof date === 'string'
    ? /^\d{4}-\d{2}-\d{2}$/.test(date) ? parseLocalDate(date) : new Date(date)
    : date
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  if (fmt === 'yyyy-MM-dd') return `${year}-${month}-${day}`
  if (fmt === 'MM-dd') return `${month}-${day}`
  if (fmt === 'M月d日') return `${d.getMonth() + 1}月${d.getDate()}日`
  if (fmt === 'yyyy年M月') return `${year}年${d.getMonth() + 1}月`
  return `${year}-${month}-${day}`
}

/** ISO timestamp at local noon of a yyyy-MM-dd date, for a historical entry in the current time zone. */
export function localNoonIso(dateStr: string) {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(y, m - 1, d, 12, 0, 0, 0).toISOString()
}

export function formatTime(date: Date | string) {
  const d = typeof date === 'string' ? new Date(date) : date
  return d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
}

export function today() {
  return formatDate(new Date())
}

export function getWeekRange(date = new Date()) {
  const d = new Date(date)
  const day = d.getDay()
  const diff = day === 0 ? -6 : 1 - day
  const mon = new Date(d)
  mon.setDate(d.getDate() + diff)
  const sun = new Date(mon)
  sun.setDate(mon.getDate() + 6)
  return { start: formatDate(mon), end: formatDate(sun) }
}

export function getMonthRange(date = new Date()) {
  const year = date.getFullYear()
  const month = date.getMonth()
  const start = formatDate(new Date(year, month, 1))
  const end = formatDate(new Date(year, month + 1, 0))
  return { start, end }
}

export function shiftDay(day: string, offset: number) {
  const date = parseLocalDate(day)
  date.setDate(date.getDate() + offset)
  return formatDate(date)
}

export function getLast7Days(day = today()) {
  return getDateRangeDays(shiftDay(day, -6), day)
}

export function getLast30Days(day = today()) {
  return getDateRangeDays(shiftDay(day, -29), day)
}

export function computeStreak(dates: string[], todayStr = today()): number {
  const recorded = new Set(dates)
  let cursor = recorded.has(todayStr) ? todayStr : shiftDay(todayStr, -1)
  let streak = 0
  while (recorded.has(cursor)) {
    streak++
    cursor = shiftDay(cursor, -1)
  }
  return streak
}

export function computeLongestStreak(dates: string[]): number {
  if (!dates.length) return 0
  const sorted = [...new Set(dates)].sort()
  let max = 1
  let cur = 1
  for (let i = 1; i < sorted.length; i++) {
    const prev = parseLocalDate(sorted[i - 1])
    prev.setDate(prev.getDate() + 1)
    if (formatDate(prev) === sorted[i]) {
      cur++
      max = Math.max(max, cur)
    } else {
      cur = 1
    }
  }
  return max
}
