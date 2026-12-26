import type { CheckIn } from '@/types'
import { computeLongestStreak, computeStreak, formatDate, getLast30Days } from './dates.ts'

type StreakRow = Pick<CheckIn, 'habit_id' | 'checked_at'>

// Both the dashboard and the report must use the same unbounded, cross-year history.
export function summarizeStreaks(rows: StreakRow[], day: string) {
  const all = new Set<string>()
  const grouped = new Map<string, Set<string>>()
  for (const row of rows) {
    const date = formatDate(row.checked_at)
    if (date > day) continue
    all.add(date)
    const dates = grouped.get(row.habit_id) ?? new Set<string>()
    dates.add(date)
    grouped.set(row.habit_id, dates)
  }
  const streakByHabit = new Map<string, number>()
  for (const [id, dates] of grouped) streakByHabit.set(id, computeStreak([...dates], day))
  return { streak: computeStreak([...all], day), streakByHabit }
}

export function statsWindow(year: number, day: string) {
  const current = year === Number(day.slice(0, 4))
  const last30 = getLast30Days(day)
  const yearStart = `${year}-01-01`
  // Early January needs part of December for the rolling chart, but not the annual metrics.
  const startDate = current && last30[0] < yearStart ? last30[0] : yearStart
  return { current, last30, startDate, endDate: current ? day : `${year}-12-31` }
}

export function summarizeYear(records: CheckIn[], year: number, day: string) {
  const byDate = new Map<string, CheckIn[]>()
  const byHabit = new Map<string, string[]>()
  const yearRecords: CheckIn[] = []
  const month = day.slice(0, 7)
  let monthTotal = 0
  for (const record of records) {
    const date = formatDate(record.checked_at)
    if (date > day) continue
    const rows = byDate.get(date) ?? []
    rows.push(record)
    byDate.set(date, rows)
    if (!date.startsWith(`${year}-`)) continue
    yearRecords.push(record)
    if (date.startsWith(month)) monthTotal++
    const dates = byHabit.get(record.habit_id) ?? []
    dates.push(date)
    byHabit.set(record.habit_id, dates)
  }
  const yearDates = [...byDate.keys()].filter(date => date.startsWith(`${year}-`)).sort().reverse()
  const heatmapData = yearDates.map(day => ({ day, value: byDate.get(day)!.length }))
  return {
    byDate, byHabit, yearRecords, yearDates, monthTotal, heatmapData,
    longest: computeLongestStreak(yearDates),
  }
}
