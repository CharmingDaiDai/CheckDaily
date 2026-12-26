import type { CheckIn } from '@/types'
import { formatDate, shiftDay } from './dates.ts'

export type StreakRow = Pick<CheckIn, 'id' | 'habit_id' | 'checked_at'>
export type CheckInRange = { habitId?: string; startDate?: string; endDate?: string }

export function localMidnight(day: string) {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d).toISOString()
}

/** Use an exclusive upper bound to include fractional seconds on short and long local days. */
export function dateBounds({ startDate, endDate }: CheckInRange) {
  return {
    from: startDate && localMidnight(startDate),
    until: endDate && localMidnight(shiftDay(endDate, 1)),
  }
}

/** Rows ordered by timestamp descending. A day missed across all habits ends every current streak. */
export async function fetchStreakRows(
  day: string,
  load: (from: number, to: number) => PromiseLike<{ data: StreakRow[] | null; error: unknown; count?: number | null }>,
  pageSize = 1000,
) {
  const rows: StreakRow[] = []
  let required = shiftDay(day, -1)
  let offset = 0
  let total: number | undefined
  for (;;) {
    const { data, error, count } = await load(offset, offset + pageSize - 1)
    if (error) throw error
    if (!data) throw new Error('未能读取连续记录')
    if (count != null) {
      if (total !== undefined && total !== count) throw new Error('连续记录有变动，请重试')
      total = count
    }
    if (total !== undefined && (offset + data.length > total || (!data.length && offset < total))) {
      throw new Error('连续记录不完整，请重试')
    }
    if (!data.length) return rows
    for (const item of data) {
      const date = formatDate(item.checked_at)
      if (date < required) return rows
      if (date === required) required = shiftDay(date, -1)
      if (date <= day) rows.push(item)
    }
    offset += data.length
    if (total !== undefined && offset >= total) return rows
  }
}

export function inRange(row: StreakRow, range: CheckInRange) {
  if (range.habitId && row.habit_id !== range.habitId) return false
  const date = formatDate(row.checked_at)
  return (!range.startDate || date >= range.startDate) && (!range.endDate || date <= range.endDate)
}

export function newestFirst(a: StreakRow, b: StreakRow) {
  return Date.parse(b.checked_at) - Date.parse(a.checked_at) || b.id.localeCompare(a.id)
}

/** Apply only confirmed changes. Merging by id also tolerates a simultaneous background fetch. */
export function mergeCheckIns<T extends StreakRow>(
  previous: T[], writes: T[], removed: Set<string>, range: CheckInRange = {},
): T[] {
  const matching = writes.filter(row => inRange(row, range))
  if (!matching.length && (!removed.size || !previous.some(row => removed.has(row.id)))) return previous
  const ids = new Set(matching.map(row => row.id))
  const kept = previous.filter(row => !removed.has(row.id) && !ids.has(row.id))
  if (!matching.length) return kept
  // The cached rows are already sorted, so the usual "check in now" path is linear.
  matching.sort(newestFirst)
  if (!kept.length || newestFirst(matching[matching.length - 1], kept[0]) <= 0) return [...matching, ...kept]
  return [...matching, ...kept].sort(newestFirst)
}
