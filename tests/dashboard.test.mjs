import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  DEFAULT_DASHBOARD, GROUP_NAME_LIMIT, dashboardSections, groupHabits, moveHabit, normalizeDashboard, sortHabits,
} from '../src/lib/dashboard.ts'

const habits = [
  { id: 'c', name: '阅读 2', created_at: '2026-02-01T10:00:00Z' },
  { id: 'a', name: '阅读 10', created_at: '2026-02-01T09:00:00+08:00' },
  { id: 'b', name: '晨跑', created_at: '2026-02-01T03:00:00Z' },
  { id: 'd', name: '阅读 2', created_at: '2026-02-01T10:00:00Z' },
]
const ids = rows => rows.map(item => item.id)

test('dashboard preferences have independent defaults and ignore malformed fields', () => {
  for (const input of [null, undefined, false, [], 'missing', 1]) {
    const prefs = normalizeDashboard(input)
    assert.deepEqual(prefs, DEFAULT_DASHBOARD)
    assert.notEqual(prefs.order, DEFAULT_DASHBOARD.order)
    assert.notEqual(prefs.groups, DEFAULT_DASHBOARD.groups)
  }
  const fromStorage = {
    sort: 'unsupported', order: ['a', 7, '', ' ', 'a', 'b'],
    groups: { a: '  晨间  ', b: false, c: '未分组', d: '大'.repeat(GROUP_NAME_LIMIT + 1), e: ' ' },
    grouped: true, compact: 'true', collapsed: true, showWeek: false, showCombos: 0,
  }
  assert.deepEqual(normalizeDashboard(fromStorage), {
    ...DEFAULT_DASHBOARD, order: ['a', 'b'], groups: { a: '晨间' },
    grouped: true, collapsed: true, showWeek: false,
  })
})

test('creation order uses actual timestamps and name order uses natural Chinese collation', () => {
  const input = [...habits].reverse()
  assert.deepEqual(ids(sortHabits(input, DEFAULT_DASHBOARD)), ['a', 'b', 'c', 'd'])
  assert.deepEqual(ids(sortHabits(input, { sort: 'name' })), ['b', 'c', 'd', 'a'])
  assert.deepEqual(ids(input), ['d', 'b', 'a', 'c'])
})

test('custom order appends new items and keeps hidden habits in place while moving in either direction', () => {
  const prefs = normalizeDashboard({ sort: 'custom', order: ['c', 'archived', 'a'] })
  const visible = sortHabits(habits, prefs)
  assert.deepEqual(ids(visible), ['c', 'a', 'b', 'd'])
  const moved = moveHabit(visible, prefs.order, 0, 1)
  assert.deepEqual(moved, ['a', 'archived', 'c', 'b', 'd'])
  const reordered = sortHabits(habits, { ...prefs, order: moved })
  assert.deepEqual(moveHabit(reordered, moved, 1, -1), ['c', 'archived', 'a', 'b', 'd'])
  assert.deepEqual(moveHabit(reordered, moved, 0, -1), moved)
  assert.deepEqual(moveHabit(reordered, moved, reordered.length - 1, 1), moved)
  assert.deepEqual(prefs.order, ['c', 'archived', 'a'])
})

test('first custom move starts from creation order and preferences survive JSON storage', () => {
  const created = sortHabits(habits, DEFAULT_DASHBOARD)
  const order = moveHabit(created, [], 1, -1)
  const settings = { ...DEFAULT_DASHBOARD, sort: 'custom', order, groups: { b: '健身' }, showCombos: false }
  const restored = normalizeDashboard(JSON.parse(JSON.stringify(settings)))
  assert.deepEqual(ids(sortHabits(habits, restored)), ['b', 'a', 'c', 'd'])
  assert.deepEqual(restored, settings)
})

test('groups follow the first sorted member, keep each internal order and place ungrouped items last', () => {
  const prefs = normalizeDashboard({
    sort: 'custom', order: ['b', 'c', 'd', 'a'], grouped: true,
    groups: { c: '阅读', a: ' 阅读 ', d: '晚间', deleted: '旧分组' },
  })
  const groups = groupHabits(habits, prefs)
  assert.deepEqual(groups.map(group => [group.name, ids(group.habits)]), [
    ['阅读', ['c', 'a']], ['晚间', ['d']], ['未分组', ['b']],
  ])
  const disabled = groupHabits(habits, { ...prefs, grouped: false })
  assert.deepEqual(disabled.map(group => [group.name, ids(group.habits)]), [['', ['b', 'c', 'd', 'a']]])
  assert.deepEqual(groupHabits([habits[2]], prefs), [{ name: '', habits: [habits[2]] }])
  assert.deepEqual(groupHabits([], prefs), [])
})

test('dragging moves the visible range without moving archived slots or modifying the draft', () => {
  const order = ['d', 'archived', 'b', 'c', 'hidden']
  const visible = sortHabits(habits, { sort: 'custom', order })
  const moved = moveHabit(visible, order, 0, 3)
  assert.deepEqual(moved, ['b', 'archived', 'c', 'a', 'hidden', 'd'])
  assert.deepEqual(moveHabit(sortHabits(habits, { sort: 'custom', order: moved }), moved, 3, -2),
    ['b', 'archived', 'd', 'c', 'hidden', 'a'])
  assert.deepEqual(order, ['d', 'archived', 'b', 'c', 'hidden'])
  assert.deepEqual(ids(visible), ['d', 'b', 'c', 'a'])
})

test('both dashboard sections keep group order and labels even when a search hides the first member', () => {
  const prefs = normalizeDashboard({ grouped: true, groups: { a: '早', b: '晚', c: '早' } })
  const counts = new Map([['a', 3], ['d', 1]])
  const lists = dashboardSections(habits, prefs, counts, '')
  assert.deepEqual(lists.pending.map(group => group.name), ['早', '晚'])
  assert.deepEqual(lists.completed.map(group => group.name), ['早', '未分组'])
  assert.equal(lists.completedCount, 2)
  const filtered = dashboardSections(habits, prefs, counts, ' 阅读 2 ')
  assert.deepEqual(filtered.completed.map(group => group.name), ['未分组'])
  assert.equal(filtered.completedCount, 1)
  assert.deepEqual(ids(filtered.pending[0].habits), ['c'])
})
