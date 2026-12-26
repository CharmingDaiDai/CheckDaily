import { useMemo } from 'react'
import { useCheckIns, useYearlyCheckInCounts } from '@/hooks/useCheckIns'
import { useHabits } from '@/hooks/useHabits'
import { computeLongestStreak, computeStreak, formatDate, getLast30Days } from '@/lib/utils'
import type { CheckIn } from '@/types'

export function useStats(year: number, day: string, habitId?: string) {
  const habits = useHabits(true)
  const current = year === Number(day.slice(0, 4))
  const last30 = getLast30Days()
  const annual = useCheckIns({
    habitId,
    startDate: current ? `${year - 1}-12-01` : `${year}-01-01`,
    endDate: `${year}-12-31`,
  })
  // Stay anchored to today when the user browses an older calendar.
  const recent = useCheckIns({ habitId, startDate: last30[0], endDate: day })
  const heatmap = useYearlyCheckInCounts(habitId, year)

  const summaries = useMemo(() => {
    const merged = new Map<string, CheckIn>()
    for (const record of annual.data ?? []) merged.set(record.id, record)
    for (const record of recent.data ?? []) merged.set(record.id, record)
    const byDate = new Map<string, CheckIn[]>()
    const byHabit = new Map<string, string[]>()
    const yearRecords: CheckIn[] = []
    const allDates: string[] = []
    for (const record of merged.values()) {
      const date = formatDate(record.checked_at)
      allDates.push(date)
      if (!byDate.has(date)) byDate.set(date, [])
      byDate.get(date)?.push(record)
      if (date.startsWith(`${year}-`)) {
        yearRecords.push(record)
        if (!byHabit.has(record.habit_id)) byHabit.set(record.habit_id, [])
        byHabit.get(record.habit_id)?.push(date)
      }
    }
    const yearDates = [...byDate.keys()].filter(date => date.startsWith(`${year}-`)).sort().reverse()
    return {
      byDate, byHabit, yearRecords, yearDates,
      streak: computeStreak(allDates, day),
      longest: computeLongestStreak(current ? allDates : yearDates),
      monthTotal: allDates.filter(date => date.startsWith(day.slice(0, 7))).length,
    }
  }, [annual.data, recent.data, year, current, day])

  return {
    ...summaries,
    habits: habits.data ?? [],
    last30,
    rolling: recent.data ?? [],
    loading: habits.isLoading || annual.isLoading || recent.isLoading,
    error: habits.error ?? annual.error ?? recent.error,
    retry: () => { void habits.refetch(); void annual.refetch(); void recent.refetch() },
    heatmap,
    heatmapData: Object.entries(heatmap.data ?? {}).map(([day, value]) => ({ day, value })),
  }
}
