import { test } from 'node:test'
import assert from 'node:assert/strict'
import { planCombo, planBackdate } from '../src/lib/checkInPlan.ts'

const active = new Set(['a', 'b', 'c'])
const habits = [...active].map(id => ({ id, archived: false })).concat({ id: 'old', archived: true })

test('a fresh combo records members in their original order', () => {
  const plan = planCombo(['c', 'a', 'b'], active, new Map())
  assert.deepEqual(plan.remaining, ['c', 'a', 'b'])
  assert.equal(plan.completed, 0)
  assert.equal(plan.done, false)
})

test('a partial combo checks each remaining active member once and still offers a full repeat', () => {
  const result = planCombo(['b', 'a', 'b', 'old', 'c'], active, new Map([['a', 2], ['b', 0]]))
  assert.deepEqual(result, {
    ids: ['b', 'a', 'c'], remaining: ['b', 'c'], completed: 1, skipped: 1, done: false,
  })
})

test('a complete combo has no pending work and an unavailable combo is never complete', () => {
  const counts = new Map([['a', 2], ['b', 1]])
  const complete = planCombo(['a', 'b', 'old'], active, counts)
  assert.equal(complete.done, true)
  assert.deepEqual(complete.remaining, [])
  const unavailable = planCombo(['old'], active, counts)
  assert.equal(unavailable.done, false)
  assert.deepEqual(unavailable.ids, [])
})

const day = '2026-01-02'
const local = (day, hour) => new Date(2026, 0, day, hour, 0, 0).toISOString()
const record = (habit_id, checked_at = local(2, 11), created_at = local(3, 13)) => ({
  habit_id, checked_at, created_at,
})

test('backdate quota uses local day and ignores on-time and other-day records', () => {
  const records = [
    record('a', local(2, 0), local(2, 23)),
    record('b', local(2, 23), local(3, 0)), record('c', local(3, 0)),
  ]
  const plan = planBackdate(habits, records, day, ['a', 'b', 'c', 'c', 'old', 'unknown'])
  assert.equal(plan.remaining, 2)
  assert.deepEqual(plan.ids, ['c'])
  assert.deepEqual(plan.available, [habits[2]])
})

test('a refreshed backdate plan excludes already saved items and never reports negative quota', () => {
  const draft = ['a', 'b']
  assert.deepEqual(planBackdate(habits, [], day, draft).ids, draft)
  const saved = [record('a'), record('b')]
  assert.deepEqual(planBackdate(habits, saved, day, draft).ids, [])
  assert.equal(planBackdate(habits, [...saved, record('old'), record('old')], day, draft).remaining, 0)
})

test('a smaller quota leaves the pending choices intact for review', () => {
  const draft = ['a', 'b']
  const plan = planBackdate(habits, [record('old'), record('c')], day, draft)
  assert.equal(plan.remaining, 1)
  assert.deepEqual(plan.ids, draft)
})

test('one backdate can top up a partial daily goal, but a retry never records it twice', () => {
  const plans = { a: { target: 4, days: [5] }, b: { target: 2, days: [5] } }
  const actual = [
    record('a', local(2, 7), local(2, 7)),
    record('b', local(2, 7), local(2, 7)), record('b', local(2, 9), local(2, 9)),
    record('c', local(2, 7), local(2, 7)),
  ]
  const before = planBackdate(habits, actual, day, ['a', 'b', 'c'], plans)
  assert.deepEqual(before.ids, ['a'])
  assert.equal(before.counts.get('a'), 1)
  assert.equal(before.remaining, 3)
  const retry = planBackdate(habits, [...actual, record('a')], day, ['a'], plans)
  assert.equal(retry.counts.get('a'), 2)
  assert.equal(retry.remaining, 2)
  assert.deepEqual(retry.ids, [])
})
