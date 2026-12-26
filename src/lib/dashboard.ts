import type { Habit } from '@/types'

export interface DashboardPreferences {
  sort: 'created' | 'name' | 'custom'
  order: string[]
  groups: Record<string, string>
  grouped: boolean
  compact: boolean
  collapsed: boolean
  showWeek: boolean
  showCombos: boolean
}

export const DEFAULT_DASHBOARD: DashboardPreferences = {
  sort: 'created', order: [], groups: {}, grouped: false,
  compact: false, collapsed: false, showWeek: true, showCombos: true,
}

export const GROUP_NAME_LIMIT = 16
const ungrouped = '未分组'

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

// Validate fields independently so a corrupt preference does not reset the rest.
export function normalizeDashboard(value: unknown): DashboardPreferences {
  const data = isRecord(value) ? value : {}
  const order = Array.isArray(data.order) ? data.order.filter(id => typeof id === 'string' && id.trim()) : []
  const groups = new Map<string, string>()
  if (isRecord(data.groups)) {
    for (const [id, raw] of Object.entries(data.groups)) {
      const name = typeof raw === 'string' ? raw.trim() : ''
      if (id.trim() && name && name !== ungrouped && name.length <= GROUP_NAME_LIMIT) groups.set(id, name)
    }
  }
  return {
    sort: data.sort === 'name' || data.sort === 'custom' ? data.sort : DEFAULT_DASHBOARD.sort,
    order: [...new Set(order)],
    groups: Object.fromEntries(groups),
    grouped: data.grouped === true,
    compact: data.compact === true,
    collapsed: data.collapsed === true,
    showWeek: data.showWeek !== false,
    showCombos: data.showCombos !== false,
  }
}

type SortableHabit = Pick<Habit, 'id' | 'name' | 'created_at'>
const collator = new Intl.Collator('zh-CN', { numeric: true, sensitivity: 'base' })

export function sortHabits<T extends SortableHabit>(
  habits: readonly T[], { sort, order }: Pick<DashboardPreferences, 'sort' | 'order'>,
): T[] {
  const positions = sort === 'custom' ? new Map(order.map((id, index) => [id, index])) : null
  return [...habits].sort((a, b) => {
    if (positions) {
      const diff = (positions.get(a.id) ?? order.length) - (positions.get(b.id) ?? order.length)
      if (diff) return diff
    }
    if (sort === 'name') {
      const diff = collator.compare(a.name, b.name)
      if (diff) return diff
    }
    return Date.parse(a.created_at) - Date.parse(b.created_at) || a.id.localeCompare(b.id)
  })
}

// Only reorder visible slots. Restored and archived habits retain their saved positions.
export function moveHabit(
  ordered: readonly SortableHabit[], savedOrder: readonly string[], index: number, offset: number,
) {
  const to = index + offset
  if (!ordered[index] || !ordered[to] || !offset) return savedOrder.slice()
  const ids = ordered.map(habit => habit.id)
  const visible = new Set(ids)
  const order = new Set([...savedOrder, ...ids])
  ids.splice(to, 0, ...ids.splice(index, 1))
  let next = 0
  return [...order].map(id => visible.has(id) ? ids[next++] : id)
}

export function groupHabits<T extends SortableHabit>(habits: readonly T[], prefs: DashboardPreferences) {
  const sorted = sortHabits(habits, prefs)
  if (!sorted.length) return []
  const groups = new Map<string, T[]>()
  const rest: T[] = []
  if (prefs.grouped) {
    for (const habit of sorted) {
      const name = prefs.groups[habit.id]
      if (!name || typeof name !== 'string') {
        rest.push(habit)
        continue
      }
      const items = groups.get(name)
      if (items) items.push(habit)
      else groups.set(name, [habit])
    }
  }
  if (!groups.size) return [{ name: '', habits: sorted }]
  if (rest.length) groups.set(ungrouped, rest)
  return Array.from(groups, ([name, habits]) => ({ name, habits }))
}

// Group before splitting the list so a check-in never changes the order or labels of other groups.
export function dashboardSections<T extends SortableHabit>(
  habits: readonly T[], prefs: DashboardPreferences, completedIds: ReadonlySet<string>, search: string,
) {
  const term = search.trim().toLowerCase()
  const pending: { name: string; habits: T[] }[] = []
  const completed: typeof pending = []
  let completedCount = 0
  for (const group of groupHabits(habits, prefs)) {
    const todo: T[] = []
    const done: T[] = []
    for (const habit of group.habits) {
      if (term && !habit.name.toLowerCase().includes(term)) continue
      if (completedIds.has(habit.id)) done.push(habit)
      else todo.push(habit)
    }
    if (todo.length) pending.push({ name: group.name, habits: todo })
    if (done.length) completed.push({ name: group.name, habits: done })
    completedCount += done.length
  }
  return { pending, completed, completedCount }
}
