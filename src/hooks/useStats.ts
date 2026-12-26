import { useMemo } from 'react'
import { useCheckIns, useStreakCheckIns } from '@/hooks/useCheckIns'
import { useHabits } from '@/hooks/useHabits'
import { statsWindow, summarizeStreaks, summarizeYear } from '@/lib/stats'

export function useStats(year: number, day: string, habitId?: string) {
  const habits = useHabits(true)
  const { current, last30, startDate, endDate } = useMemo(() => statsWindow(year, day), [year, day])
  const annual = useCheckIns({ habitId, startDate, endDate })
  const history = useStreakCheckIns(current)
  const summaries = useMemo(() => summarizeYear(annual.data ?? [], year, day), [annual.data, year, day])
  const rolling = useMemo(() => last30.flatMap(date => summaries.byDate.get(date) ?? []), [last30, summaries])
  const streaks = useMemo(() => {
    if (!current || history.error || !history.data) return undefined
    return summarizeStreaks(history.data, day)
  }, [current, history.error, history.data, day])

  return {
    ...summaries,
    habits: habits.data ?? [],
    last30,
    rolling,
    streaks,
    streakError: current && history.error,
    retryStreaks: () => void history.refetch(),
    loading: habits.isPending || annual.isPending,
    error: habits.error || annual.error || (habits.isPaused && !habits.data) || (annual.isPaused && !annual.data),
    retry: () => { void habits.refetch(); void annual.refetch() },
  }
}
