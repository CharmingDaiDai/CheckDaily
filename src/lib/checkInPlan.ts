import type { CheckIn, Habit } from '@/types'
import { formatDate } from './dates.ts'

export const MAX_BACKDATE_DAYS = 7
export const MAX_PER_DAY = 3

export function planCombo(habitIds: string[], active: ReadonlySet<string>, counts: ReadonlyMap<string, number>) {
  // Old or imported combinations may contain duplicate IDs and unavailable members.
  const members = new Set(habitIds)
  const ids = [...members].filter(id => active.has(id))
  const remaining = ids.filter(id => !(counts.get(id) ?? 0))
  return {
    ids,
    remaining,
    completed: ids.length - remaining.length,
    skipped: members.size - ids.length,
    done: ids.length > 0 && !remaining.length,
  }
}

export function planBackdate<T extends Pick<Habit, 'id' | 'archived'>>(
  habits: T[],
  records: Pick<CheckIn, 'habit_id' | 'checked_at' | 'created_at'>[],
  date: string,
  selected: string[],
) {
  const recorded = new Set<string>()
  let used = 0
  for (const item of records) {
    if (formatDate(item.checked_at) !== date) continue
    recorded.add(item.habit_id)
    if (formatDate(item.created_at) !== date) used++
  }
  const remaining = Math.max(0, MAX_PER_DAY - used)
  const available = habits.filter(habit => !habit.archived && !recorded.has(habit.id))
  const selectedIds = new Set(selected)
  const ids = available.filter(habit => selectedIds.has(habit.id)).map(habit => habit.id)
  return { available, remaining, ids }
}
