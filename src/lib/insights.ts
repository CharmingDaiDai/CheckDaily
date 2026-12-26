import { formatDate, getDateRangeDays, shiftDay } from './dates.ts'
import { forEachPage, type LoadPage } from './pagination.ts'
import type { CheckIn, Habit } from '@/types'

type RecordDate = Pick<CheckIn, 'checked_at' | 'habit_id'>
type ReportHabit = Pick<Habit, 'id' | 'name' | 'archived'>
type DayTotals = { count: number; habits: Map<string, number> }
type HistoryIndex = { day: string; days: Map<string, DayTotals>; count: number; firstMonth: string }
export type MonthlyReport = ReturnType<typeof monthlyReport>

// Only retain counts. A month change then visits at most two calendar months.
function addPage(history: HistoryIndex, rows: readonly RecordDate[]) {
  const { day, days } = history
  for (const row of rows) {
    const date = formatDate(row.checked_at)
    if (!/^\d{4}-\d\d-\d\d$/.test(date) || date > day) continue
    const month = date.slice(0, 7)
    if (month < history.firstMonth) history.firstMonth = month
    let entry = days.get(date)
    if (!entry) {
      entry = { count: 0, habits: new Map() }
      days.set(date, entry)
    }
    entry.count++
    entry.habits.set(row.habit_id, (entry.habits.get(row.habit_id) ?? 0) + 1)
    history.count++
  }
}

export function indexHistory(rows: readonly RecordDate[], day: string): HistoryIndex {
  const history = { day, days: new Map<string, DayTotals>(), count: 0, firstMonth: day.slice(0, 7) }
  addPage(history, rows)
  return history
}

export async function fetchHistory(day: string, load: LoadPage<RecordDate>) {
  const history = indexHistory([], day)
  await forEachPage(load, rows => addPage(history, rows))
  return history
}

export function validReportMonth(value: unknown, day: string): value is string {
  return typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
    && value >= '1900-01' && value <= day.slice(0, 7)
}

export function shiftMonth(month: string, offset: number) {
  const [year, number] = month.split('-').map(Number)
  return formatDate(new Date(year, number - 1 + offset, 1)).slice(0, 7)
}

export function historyMonths({ day, firstMonth }: HistoryIndex, selected?: string) {
  const current = day.slice(0, 7)
  const earliest = validReportMonth(selected, day) && selected < firstMonth ? selected : firstMonth
  const values = [current]
  while (values[values.length - 1] > earliest && values[values.length - 1] > '1900-01') {
    values.push(shiftMonth(values[values.length - 1], -1))
  }
  return values
}

function comparePeriod(history: HistoryIndex, month: string, length: number) {
  const start = month + '-01'
  const end = shiftDay(start, length - 1)
  let count = 0
  let active = 0
  for (const date of getDateRangeDays(start, end)) {
    const total = history.days.get(date)?.count ?? 0
    count += total
    if (total) active++
  }
  return { start, end, active, count }
}

const labels = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
type Weekday = { label: string; elapsed: number; active: number; count: number }

function suggestion(distribution: Weekday[], elapsed: number, active: number) {
  if (!active) return '可以从最容易完成的一个习惯开始，选一个固定时间试试。'
  if (elapsed < 7) return '还没有满一周。可以先按自己的节奏打卡，一周后再回顾哪几天最容易坚持。'
  if (active === elapsed) return '统计期内每天都有打卡。回想一下，哪项日常安排最能帮你坚持？'
  const gaps = distribution.filter(item => item.elapsed > item.active)
  const weakest = gaps.sort((a, b) => a.active / a.elapsed - b.active / b.elapsed || b.elapsed - a.elapsed)[0]
  return `这个月的 ${weakest.elapsed} 个${weakest.label}中，有 ${weakest.active} 天打了卡。想提高频率的话，可以试着在${weakest.label}的固定活动后安排一项小习惯。`
}

export function monthlyReport(history: HistoryIndex, habits: readonly ReportHabit[], selected: string) {
  const current = history.day.slice(0, 7)
  const month = validReportMonth(selected, history.day) ? selected : current
  const start = month + '-01'
  const last = shiftDay(shiftMonth(month, 1) + '-01', -1)
  const end = month === current ? history.day : last
  const calendar = getDateRangeDays(start, last).map(date => ({
    date, count: history.days.get(date)?.count ?? 0, future: date > end, today: date === history.day,
    weekday: (new Date(date + 'T12:00:00').getDay() + 6) % 7,
  }))
  const dates = calendar.filter(item => !item.future)
  const distribution = labels.map(label => ({ label, elapsed: 0, active: 0, count: 0 }))
  const rankings = new Map<string, { id: string; count: number; active: number }>()
  let count = 0
  let active = 0
  for (const { date, weekday: index } of dates) {
    const weekday = distribution[index]
    weekday.elapsed++
    const totals = history.days.get(date)
    if (!totals) continue
    weekday.active++
    weekday.count += totals.count
    count += totals.count
    active++
    for (const [id, n] of totals.habits) {
      const item = rankings.get(id) ?? { id, count: 0, active: 0 }
      item.active++
      item.count += n
      rankings.set(id, item)
    }
  }
  const byId = new Map(habits.map(habit => [habit.id, habit]))
  const ranking = [...rankings.values()].map(item => {
    const habit = byId.get(item.id)
    return { ...item, name: habit?.name ?? '未知习惯', archived: habit?.archived ?? false }
  }).sort((a, b) => b.count - a.count || b.active - a.active || a.name.localeCompare(b.name, 'zh-CN') || a.id.localeCompare(b.id))

  // Use equal-length windows so e.g. March 29–31 never inflate a comparison with February.
  const previousEnd = shiftDay(start, -1)
  const length = Math.min(dates.length, Number(previousEnd.slice(-2)))
  const comparison = {
    length,
    selected: comparePeriod(history, month, length),
    previous: comparePeriod(history, previousEnd.slice(0, 7), length),
  }
  return {
    month, start, end, count, active, elapsed: dates.length, comparison, calendar, distribution, ranking,
    suggestion: suggestion(distribution, dates.length, active),
  }
}

const milestones = [
  ['初次打卡', 'count', 1],
  ['七日足迹', 'active', 7],
  ['三十天的积累', 'active', 30],
  ['百次打卡', 'count', 100],
  ['一年足迹', 'active', 365],
  ['千次打卡', 'count', 1000],
] as const

export function achievements(history: HistoryIndex) {
  return milestones.map(([name, metric, target]) => {
    const value = metric === 'count' ? history.count : history.days.size
    const unit = metric === 'count' ? '次' : '天'
    const description = metric === 'count' ? `累计打卡 ${target} 次` : `累计活跃 ${target} 天`
    return { name, target, value, unit, description, unlocked: value >= target }
  })
}

export function comparisonText({ selected, previous }: MonthlyReport['comparison']) {
  function delta(n: number, unit: string) {
    return n === 0 ? '持平' : `${n > 0 ? '增加' : '减少'} ${Math.abs(n)} ${unit}`
  }
  return `打卡次数${delta(selected.count - previous.count, '次')}，活跃天数${delta(selected.active - previous.active, '天')}。`
}

export function reportText(report: MonthlyReport) {
  const { start, end, count, active, elapsed, ranking, distribution, comparison } = report
  return [
    `CheckDaily · ${formatDate(start, 'yyyy年M月')}打卡月报`,
    `${start} 至 ${end}（本地日期）`,
    '',
    `打卡 ${count} 次，活跃 ${active} / ${elapsed} 天，记录 ${ranking.length} 项习惯。`,
    '',
    `上月同期对比（各月前 ${comparison.length} 天）`,
    ...[comparison.selected, comparison.previous].map(period =>
      `${period.start} 至 ${period.end}　打卡 ${period.count} 次，活跃 ${period.active} 天`),
    comparisonText(comparison),
    '',
    '按星期分布',
    ...distribution.map(item => item.elapsed
      ? `${item.label}　${item.count} 次，活跃 ${item.active} / ${item.elapsed} 天` : `${item.label}　尚未到来`),
    '',
    '习惯排行',
    ...ranking.map((item, index) =>
      `${index + 1}. ${item.name.replace(/\s+/g, ' ')}${item.archived ? '（已归档）' : ''}　${item.count} 次，活跃 ${item.active} 天`),
    '',
    report.suggestion,
  ].join('\n')
}
