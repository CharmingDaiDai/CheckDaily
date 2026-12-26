import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  achievements, comparisonText, fetchHistory, historyMonths, indexHistory, monthlyReport, reportText, shiftMonth, validReportMonth,
} from '../src/lib/insights.ts'

const habits = [
  { id: 'habit-1', name: '阅读', archived: false },
  { id: 'habit-2', name: '跑步', archived: true },
]
const row = (date, habit_id = 'habit-1', hour = 12) => ({
  habit_id, checked_at: new Date(date + 'T' + String(hour).padStart(2, '0') + ':00:00').toISOString(),
})

test('month selection crosses years and compares only elapsed local days of an unfinished month', () => {
  assert.equal(shiftMonth('2025-12', 1), '2026-01')
  assert.equal(shiftMonth('2026-01', -1), '2025-12')
  const history = indexHistory([
    row('2025-12-01'), row('2025-12-02', 'habit-1', 23), row('2025-12-03'),
    row('2026-01-01', 'habit-1', 0), row('2026-01-01', 'habit-2', 23),
    row('2026-01-03'), { habit_id: 'x', checked_at: 'invalid' },
  ], '2026-01-02')
  assert.equal(history.firstMonth, '2025-12')
  assert.deepEqual(historyMonths(history), ['2026-01', '2025-12'])
  assert.equal(history.count, 5)
  assert.equal(history.days.size, 4)
  const report = monthlyReport(history, habits, '2026-02')
  assert.equal(report.month, '2026-01')
  assert.equal(report.end, '2026-01-02')
  assert.deepEqual(report.comparison, {
    length: 2,
    previous: { start: '2025-12-01', end: '2025-12-02', count: 2, active: 2 },
    selected: { start: '2026-01-01', end: '2026-01-02', count: 2, active: 1 },
  })
  assert.equal(comparisonText(report.comparison), '打卡次数持平，活跃天数减少 1 天。')
  assert.match(report.suggestion, /一周/)
})

test('month picker includes intervening months with no records and stops at the earliest month', () => {
  assert.deepEqual(historyMonths(indexHistory([], '2026-05-01')), ['2026-05'])
  const history = indexHistory([row('2025-11-15')], '2026-02-01')
  assert.deepEqual(historyMonths(history), ['2026-02', '2026-01', '2025-12', '2025-11'])
  assert.equal(monthlyReport(history, habits, '2025-12').count, 0)
})

test('a 31-day month keeps its full totals while comparing the first 28 or 29 days to February', () => {
  for (const [year, length] of [['2024', 29], ['2025', 28]]) {
    const history = indexHistory([
      row(year + '-02-' + length), row(year + '-03-' + length),
      row(year + '-03-30'), row(year + '-03-31'),
    ], year + '-04-01')
    const report = monthlyReport(history, habits, year + '-03')
    assert.equal(report.elapsed, 31)
    assert.equal(report.count, 3)
    assert.equal(report.active, 3)
    assert.equal(report.comparison.length, length)
    assert.equal(report.comparison.selected.count, 1)
    assert.equal(report.comparison.previous.count, 1)
    assert.equal(report.comparison.previous.end, year + '-02-' + length)
    assert.equal(monthlyReport(history, habits, year + '-02').elapsed, length)
  }
})

test('weekday distribution and rankings count repeats without inflating active days or omitting archives', () => {
  const history = indexHistory([
    row('2026-01-05', 'habit-1', 0), row('2026-01-05', 'habit-1', 23),
    row('2026-01-05', 'habit-2'), row('2026-01-11', 'habit-2'), row('2026-01-11', 'unknown'),
  ], '2026-01-11')
  const report = monthlyReport(history, habits, '2026-01')
  assert.equal(report.count, 5)
  assert.equal(report.active, 2)
  assert.deepEqual(report.distribution[0], { label: '周一', elapsed: 1, active: 1, count: 3 })
  assert.deepEqual(report.distribution[6], { label: '周日', elapsed: 2, active: 1, count: 2 })
  assert.deepEqual(report.ranking.map(({ name, count, active, archived }) => [name, count, active, archived]), [
    ['跑步', 2, 2, true], ['阅读', 2, 1, false], ['未知习惯', 1, 1, false],
  ])
  assert.equal(report.distribution.reduce((n, item) => n + item.elapsed, 0), 11)
  assert.equal(report.distribution.reduce((n, item) => n + item.active, 0), report.active)
  assert.match(report.suggestion, /周四/)
})

test('the text export includes all aggregate totals and no account, note or row data', () => {
  const history = indexHistory([{
    ...row('2026-01-05', 'habit-2'), note: 'PRIVATE', user_id: 'user-1', id: 'record-1',
  }], '2026-01-07')
  const text = reportText(monthlyReport(history, habits, '2026-01'))
  assert.match(text, /2026-01-01 至 2026-01-07/)
  assert.match(text, /2025-12-01 至 2025-12-07/)
  assert.match(text, /跑步（已归档）/)
  assert.match(text, /周一.1 次/)
  assert.doesNotMatch(text, /habit-2|PRIVATE|user-1|record-1|NaN|undefined/)
})

test('cumulative achievements respond to backdates and deletion independently of the selected month', () => {
  const rows = Array.from({ length: 7 }, (_, index) => row('2026-01-0' + (index + 1)))
  const full = indexHistory(rows, '2026-01-07')
  assert.match(monthlyReport(full, habits, '2026-01').suggestion, /每天/)
  assert.equal(achievements(full).filter(badge => badge.unlocked).length, 2)
  const afterUndo = indexHistory(rows.slice(0, 6), '2026-02-01')
  assert.equal(achievements(afterUndo).filter(badge => badge.unlocked).length, 1)
  const emptyMonth = monthlyReport(afterUndo, habits, '2026-02')
  assert.equal(emptyMonth.count, 0)
  assert.equal(emptyMonth.comparison.previous.count, 1)
  assert.deepEqual(emptyMonth.ranking, [])
  assert.equal(achievements(indexHistory([], '2026-02-01')).some(item => item.unlocked), false)
})

test('large histories keep only per-day and per-habit counts', () => {
  const rows = Array.from({ length: 25000 }, (_, i) => row('2026-05-01', habits[i % 2].id))
  const history = indexHistory(rows, '2026-05-01')
  assert.equal(history.days.size, 1)
  assert.equal(history.days.get('2026-05-01').habits.size, 2)
  const report = monthlyReport(history, habits, '2026-05')
  assert.equal(report.ranking[0].count, 12500)
  assert.equal(report.active, 1)
  assert.equal(achievements(history).filter(badge => badge.unlocked).length, 3)
})

test('history folds pages at the server limit without retaining individual rows', async () => {
  const rows = [row('2025-12-31'), row('2026-01-01'), row('2026-01-01'), row('2026-01-01', 'habit-2'), row('2026-01-02')]
  const offsets = []
  const result = await fetchHistory('2026-01-02', async (from, to) => {
    offsets.push(from)
    assert.equal(to - from, 999)
    const data = rows.slice(from, from + 2).map(item => ({ ...item, note: 'PRIVATE', id: 'SECRET' }))
    return { data, count: from === 0 ? rows.length : null }
  })
  assert.deepEqual(offsets, [0, 2, 4])
  assert.deepEqual(result, indexHistory(rows, '2026-01-02'))
  assert.deepEqual(result.days.get('2026-01-01'), { count: 3, habits: new Map([['habit-1', 2], ['habit-2', 1]]) })
})

test('an incomplete, changing or failed history cannot produce a partial report', async () => {
  const first = { data: [row('2026-01-01')], count: 2 }
  for (const second of [{ data: [] }, { data: null }, { data: first.data, count: 3 }, { error: new Error('offline') }]) {
    await assert.rejects(fetchHistory('2026-01-02', async from => from ? second : first))
  }
})

test('calendar starts on Monday, shows the whole leap month and distinguishes today from future dates', () => {
  const history = indexHistory([row('2024-02-01'), row('2024-02-01'), row('2024-02-29')], '2024-02-12')
  const report = monthlyReport(history, habits, '2024-02')
  assert.equal(report.calendar.length, 29)
  assert.deepEqual(report.calendar[0], { date: '2024-02-01', count: 2, weekday: 3, today: false, future: false })
  assert.equal(report.calendar[3].weekday, 6)
  assert.equal(report.calendar[4].weekday, 0)
  assert.deepEqual(report.calendar[11], { date: '2024-02-12', count: 0, weekday: 0, today: true, future: false })
  assert.equal(report.calendar[28].future, true)
  assert.equal(report.calendar[28].count, 0)
  assert.equal(report.calendar.filter(cell => !cell.future).length, report.elapsed)
  assert.equal(report.calendar.reduce((sum, cell) => sum + cell.count, 0), report.count)
})

test('selected month survives deletion of its last entry, invalid and future month links fall back to today', () => {
  const history = indexHistory([row('2026-01-01')], '2026-01-04')
  assert.deepEqual(historyMonths(history, '2025-11'), ['2026-01', '2025-12', '2025-11'])
  assert.equal(monthlyReport(history, habits, '2025-11').count, 0)
  assert.equal(validReportMonth('1900-01', history.day), true)
  for (const month of [null, 1, {}, '0000-01', '1899-12', '2025-13', '2026-1', '2026-02', '2025-11-02']) {
    assert.equal(validReportMonth(month, history.day), false)
    assert.deepEqual(historyMonths(history, month), ['2026-01'])
    assert.equal(monthlyReport(history, habits, month).month, '2026-01')
  }
  assert.equal(historyMonths({ ...history, firstMonth: '0001-01' }).at(-1), '1900-01')
})

test('history checks the count again on the final capped page to detect concurrent additions', async () => {
  const rows = Array.from({ length: 7 }, () => row('2026-01-01'))
  const checks = []
  await assert.rejects(fetchHistory('2026-01-01', async (from, to, checkTotal) => {
    if (checkTotal) checks.push(from)
    const total = from === 0 ? 7 : 8
    return { data: rows.slice(from, Math.min(from + 2, to + 1)), count: checkTotal ? total : null, error: null }
  }), /变化/)
  assert.deepEqual(checks, [0, 6])
})
