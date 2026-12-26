import assert from 'node:assert/strict'
import test from 'node:test'
import { getDateRangeDays, localNoonIso } from '../src/lib/dates.ts'
import { statsWindow, summarizeStreaks, summarizeYear } from '../src/lib/stats.ts'

function record(date, habit = 'read', id = date) {
  return { id, habit_id: habit, checked_at: localNoonIso(date) }
}

test('the live streak spans New Year, but annual longest and counts stop at January 1', () => {
  const day = '2026-01-02'
  const rows = ['2026-01-02', '2026-01-01', '2025-12-31'].map(date => record(date))
  const { streak, streakByHabit } = summarizeStreaks(rows, day)
  const annual = summarizeYear(rows, 2026, day)
  assert.equal(streak, 3)
  assert.equal(streakByHabit.get('read'), 3)
  assert.equal(annual.longest, 2)
  assert.equal(annual.monthTotal, 2)
  assert.equal(annual.yearRecords.length, 2)
  assert.equal(annual.byHabit.get('read').length, 2)
  assert.equal(annual.byDate.get('2025-12-31').length, 1)
  assert.deepEqual(annual.heatmapData, [
    { day: '2026-01-02', value: 1 }, { day: '2026-01-01', value: 1 },
  ])
})

test('a long chain is independent of the year and does not require a check-in today', () => {
  const dates = getDateRangeDays('2024-01-01', '2025-12-31')
  const rows = dates.map(date => record(date))
  const current = summarizeStreaks(rows, '2026-01-01')
  assert.equal(current.streak, 731)
  assert.equal(current.streakByHabit.get('read'), 731)
  assert.equal(summarizeStreaks(rows, '2026-01-02').streak, 0)
  assert.equal(summarizeYear(rows, 2024, '2026-01-01').longest, 366)
})

test('alternating habits keep the global chain without extending the individual chains', () => {
  const day = '2025-03-03'
  const rows = [
    record('2025-03-04', 'run'), record(day, 'read'), record(day, 'read', 'again'),
    record('2025-03-02', 'run'), record('2025-03-01', 'read'), record('2025-02-28', 'run'),
  ]
  const live = summarizeStreaks(rows, day)
  assert.equal(live.streak, 4)
  assert.equal(live.streakByHabit.get('read'), 1)
  assert.equal(live.streakByHabit.get('run'), 1)
  const yearly = summarizeYear(rows, 2025, day)
  assert.equal(yearly.monthTotal, 4)
  assert.equal(yearly.yearRecords.length, 5)
  assert.equal(yearly.longest, 4)
  assert.equal(yearly.yearDates.length, 4)
  assert.equal(yearly.heatmapData[0].value, 2)
  assert.deepEqual(yearly.byDate.get(day), rows.slice(1, 3))
})

test('the live query includes the rolling window, historical queries include only the chosen year', () => {
  const january = statsWindow(2026, '2026-01-02')
  assert.equal(january.startDate, '2025-12-04')
  assert.equal(january.endDate, '2026-01-02')
  assert.equal(january.last30.length, 30)
  assert.equal(january.last30[0], january.startDate)
  assert.equal(january.last30.at(-1), january.endDate)
  assert.equal(statsWindow(2026, '2026-12-14').startDate, '2026-01-01')
  const prior = statsWindow(2025, '2026-01-02')
  assert.equal(prior.startDate, '2025-01-01')
  assert.equal(prior.endDate, '2025-12-31')
  assert.deepEqual(prior.last30, january.last30)
})

test('heatmap, day details, and annual totals agree for a year with over a thousand records', () => {
  const days = getDateRangeDays('2024-01-01', '2024-12-31')
  const rows = days.flatMap(day => ['read', 'run', 'walk'].map(habit => record(day, habit, day + habit)))
  const yearly = summarizeYear(rows, 2024, '2026-01-02')
  assert.equal(yearly.yearRecords.length, 1098)
  assert.equal(yearly.heatmapData.length, 366)
  assert.equal(yearly.heatmapData.reduce((sum, entry) => sum + entry.value, 0), 1098)
  for (const { day, value } of yearly.heatmapData) {
    assert.equal(value, 3)
    assert.equal(yearly.byDate.get(day).length, value)
  }
})

test('a year without records stays empty and never borrows the live trend', () => {
  const yearly = summarizeYear([], 2023, '2026-01-01')
  assert.equal(yearly.longest, 0)
  assert.equal(yearly.monthTotal, 0)
  assert.deepEqual(yearly.yearDates, [])
  assert.deepEqual(yearly.heatmapData, [])
  assert.equal(summarizeStreaks([], '2026-01-01').streak, 0)
})
