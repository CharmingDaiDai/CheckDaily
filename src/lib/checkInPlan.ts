import type { CheckIn, Habit } from '@/types'
import { planFor, type HabitPlans } from './habitPlans.ts'
import { formatDate } from './dates.ts'

export const MAX_BACKDATE_DAYS = 7
export const MAX_PER_DAY = 3

export function planCombo(
  habitIds: string[], active: ReadonlySet<string>, counts: ReadonlyMap<string, number>, plans: HabitPlans = {},
) {
  // Old or imported combinations may contain duplicate IDs and unavailable members.
  const members = new Set(habitIds)
  const ids = [...members].filter(id => active.has(id))
  const remaining = ids.filter(id => (counts.get(id) ?? 0) < planFor(plans, id).target)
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
  plans: HabitPlans = {},
) {
  const counts = new Map<string, number>()
  const backdated = new Set<string>()
  let used = 0
  for (const item of records) {
    if (formatDate(item.checked_at) !== date) continue
    counts.set(item.habit_id, (counts.get(item.habit_id) ?? 0) + 1)
    if (formatDate(item.created_at) !== date) {
      backdated.add(item.habit_id)
      used++
    }
  }
  const remaining = Math.max(0, MAX_PER_DAY - used)
  // Even for multi-check-in goals, never repeat a backdate on retry or after a lost response.
  const available = habits.filter(habit => !habit.archived && !backdated.has(habit.id)
    && (counts.get(habit.id) ?? 0) < planFor(plans, habit.id).target)
  const selectedIds = new Set(selected)
  const ids = available.filter(habit => selectedIds.has(habit.id)).map(habit => habit.id)
  return { available, remaining, ids, counts }
}
