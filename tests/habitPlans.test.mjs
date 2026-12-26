import test from 'node:test'
import assert from 'node:assert/strict'
import {
  nextPlanDay, reviewWeek, DEFAULT_PLAN, WEEKEND, WORKDAYS, localTime, normalizePlans, planFor, planLabel,
  samePlan, templates, todayPlan, validPlan,
} from '../src/lib/habitPlans.ts'
import { preferenceKey, readPlans, restorePlans, saveHabitPlan } from '../src/lib/preferences.ts'
import { getIcon, suggestIcon } from '../src/lib/habitIconCatalog.ts'
import { planCombo } from '../src/lib/checkInPlan.ts'
import { dashboardSections, DEFAULT_DASHBOARD } from '../src/lib/dashboard.ts'

const habits = ['a', 'b', 'c'].map(id => ({ id, name: id, created_at: '2026-01-01' }))
const plans = { a: { days: WORKDAYS, target: 3, reminder: '09:00' }, b: { days: WEEKEND, target: 2 } }

test('legacy habits default to one daily check-in, templates are editable valid plans with matching icons', () => {
  assert.equal(planFor({}, 'missing'), DEFAULT_PLAN)
  assert.equal(planFor({}, 'constructor'), DEFAULT_PLAN)
  assert.equal(planLabel(DEFAULT_PLAN), '每天 · 1 次')
  assert.equal(planLabel(plans.a), '周一至周五 · 3 次 · 09:00 提醒')
  assert.equal(planLabel(plans.b), '周末 · 2 次')
  assert.equal(planLabel({ target: 1, days: [1, 4, 7] }), '周一、四、日 · 1 次')
  assert.equal(new Set(templates.map(item => item.name)).size, templates.length)
  for (const item of templates) {
    assert.ok(validPlan(item))
    assert.notEqual(getIcon(suggestIcon(item.name, false)).key, 'target')
    assert.ok(item.name.length <= 30)
  }
})

test('plans validate day and minute boundaries, discard unknown fields and recover good sibling plans', () => {
  const good = { days: [7, 1], target: 99, reminder: '23:59', note: 'private' }
  const invalid = [null, [], 5, {}, ...[
    { target: 0 }, { target: '1' }, { target: 100 }, { target: 1.5 }, { days: [] }, { days: [0] },
    { days: [1, 1] }, { days: [8] }, { days: ['1'] }, { reminder: '24:00' }, { reminder: '2:30' },
    { reminder: '12:60' }, { reminder: '05:05:05' }, { reminder: null },
  ].map(change => ({ ...good, ...change }))]
  for (const item of invalid) {
    assert.equal(validPlan(item), false)
    assert.throws(() => normalizePlans({ broken: item }, true), /打卡计划/)
    assert.deepEqual(normalizePlans({ good, bad: item }), { good: { days: [1, 7], target: 99, reminder: '23:59' } })
  }
  assert.deepEqual(good.days, [7, 1])
  assert.ok(samePlan(normalizePlans({ good }).good, { days: [1, 7], target: 99, reminder: '23:59' }))
  assert.ok(!samePlan(plans.a, { ...plans.a, reminder: '08:00' }))
  assert.equal(validPlan({ ...good, reminder: '00:00' }), true)
  assert.deepEqual(readPlans('{'), {})
})

test('daily targets, optional activity and reminder status follow local weekdays across New Year and DST', () => {
  const counts = new Map([['a', 2], ['b', 4], ['c', 1]])
  for (const day of ['2025-12-31', '2026-01-01', '2026-03-09', '2026-11-02']) {
    const result = todayPlan(habits, plans, counts, day, '09:00')
    assert.deepEqual(result.scheduled, [habits[0], habits[2]])
    assert.deepEqual(result.rest, [habits[1]])
    assert.deepEqual([...result.completed], ['c'])
    assert.deepEqual([...result.due], ['a'])
    const filtered = dashboardSections(result.scheduled, DEFAULT_DASHBOARD, result.completed, '')
    assert.deepEqual(filtered.pending[0].habits, [habits[0]])
    assert.equal(filtered.completedCount, 1)
  }
  for (const day of ['2026-01-03', '2026-03-08', '2026-11-01']) {
    const result = todayPlan(habits, plans, counts, day, '23:59')
    assert.deepEqual(result.scheduled, habits.slice(1))
    assert.deepEqual([...result.completed], ['b', 'c'])
    assert.equal(result.due.size, 0)
  }
  assert.equal(todayPlan([habits[1]], plans, counts, '2026-01-01', '23:59').scheduled.length, 0)
})

test('reminder appears at its minute, clears at target, and returns after undo', () => {
  const counts = new Map()
  const result = minute => todayPlan(habits, plans, counts, '2026-01-01', minute)
  assert.equal(localTime(new Date('2026-01-01T08:09:59')), '08:09')
  assert.equal(result('08:59').due.size, 0)
  assert.equal(result('09:00').due.size, 1)
  for (const n of [1, 2, 3, 4, 2]) {
    counts.set('a', n)
    assert.equal(result('10:00').completed.has('a'), n >= 3)
    assert.equal(result('10:00').due.has('a'), n < 3)
  }
})

test('combo skips rest days, keeps partially complete goals, and records at most one per habit per click', () => {
  const counts = new Map([['a', 2], ['c', 1]])
  const active = new Set(todayPlan(habits, plans, counts, '2026-01-01', '09:00').scheduled.map(h => h.id))
  const combo = () => planCombo(['a', 'b', 'a', 'c', 'archived'], active, counts, plans)
  assert.deepEqual(combo(), { ids: ['a', 'c'], remaining: ['a'], completed: 1, skipped: 2, done: false })
  counts.set('a', 3)
  assert.equal(combo().done, true)
  assert.deepEqual(combo().remaining, [])
})

test('saved plans are per account, merge concurrent changes, preserve explicit resets and tolerate blocked storage', () => {
  const store = new Map()
  globalThis.localStorage = { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) }
  globalThis.window = new EventTarget()
  try {
    assert.equal(saveHabitPlan('u', 'a', plans.a), true)
    assert.equal(saveHabitPlan('u', 'b', plans.b), true)
    assert.equal(saveHabitPlan('u', 'a', DEFAULT_PLAN), true)
    assert.equal(restorePlans('u', plans), 0)
    assert.equal(restorePlans('v', plans), 2)
    assert.equal(restorePlans('v', plans), 0)
    assert.equal(saveHabitPlan('u', 'a', { ...plans.a, target: 0 }), false)
    assert.equal(saveHabitPlan('', 'a', plans.a), false)
    assert.deepEqual(readPlans(store.get(preferenceKey('u', 'plans'))), { a: DEFAULT_PLAN, b: plans.b })
    assert.deepEqual(readPlans(store.get(preferenceKey('v', 'plans'))), plans)
    localStorage.setItem = () => { throw new Error('quota') }
    assert.equal(saveHabitPlan('u', 'a', plans.a), false)
    assert.throws(() => restorePlans('u', { new: plans.a }), /保存/)
    localStorage.getItem = () => { throw new Error('blocked') }
    assert.equal(saveHabitPlan('u', 'a', plans.a), false)
    assert.throws(() => restorePlans('u', plans), /核对/)
  } finally {
    delete globalThis.window
    delete globalThis.localStorage
  }
})

test('goal review uses the current plan, skips days before creation and includes real rest-day counts', () => {
  const plan = { target: 2, days: [1, 3, 5] }
  const week = reviewWeek(plan, '2026-01-02', '2025-12-30T10:00:00', new Map([
    ['2025-12-29', 2], ['2025-12-31', 3], ['2026-01-01', 4], ['2026-01-02', 1],
  ]))
  assert.equal(week.days.length, 7)
  assert.equal(week.planned, 2)
  assert.equal(week.met, 1)
  assert.equal(week.days[2].label, '未创建')
  assert.equal(week.days[4].label, '达标')
  assert.equal(week.days[5].label, '休息')
  assert.equal(week.days[5].count, 4)
  assert.equal(week.days[6].label, '进行中')
  assert.equal(nextPlanDay(plan, '2026-01-02'), '周一')
  assert.equal(nextPlanDay(plan, '2026-01-04'), '周一')
  assert.equal(nextPlanDay(plan, '2026-01-01'), '周五')
})
