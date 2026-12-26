import { formatDate, getLast7Days } from './dates.ts'

export const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日']
export const DAILY = [1, 2, 3, 4, 5, 6, 7]
export const WORKDAYS = DAILY.slice(0, 5)
export const WEEKEND = DAILY.slice(5)
export const MAX_TARGET = 99

export interface HabitPlan {
  target: number
  days: number[]
  reminder?: string
}

export type HabitPlans = Record<string, HabitPlan>
export const DEFAULT_PLAN: HabitPlan = { target: 1, days: DAILY }

export const templates = [
  { name: '喝水', target: 6, days: DAILY },
  { name: '阅读 20 分钟', target: 1, days: DAILY },
  { name: '晨跑', target: 1, days: [1, 3, 5] },
  { name: '专注 25 分钟', target: 2, days: WORKDAYS },
  { name: '拉伸放松', target: 1, days: [2, 4, 6] },
  { name: '背单词', target: 1, days: WORKDAYS },
  { name: '户外散步', target: 1, days: WEEKEND },
  { name: '睡前日记', target: 1, days: DAILY },
]

export function validPlan(value: unknown): value is HabitPlan {
  if (!value || typeof value !== 'object') return false
  const { target, days, reminder } = value as Partial<HabitPlan>
  return typeof target === 'number' && Number.isInteger(target) && target >= 1 && target <= MAX_TARGET
    && Array.isArray(days) && days.length > 0 && days.length <= 7
    && days.every(day => DAILY.includes(day)) && new Set(days).size === days.length
    && (reminder === undefined || (typeof reminder === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(reminder)))
}

// Preserve valid sibling plans in local storage. A malformed backup must fail before any writes.
export function normalizePlans(data: unknown, strict = false): HabitPlans {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    if (strict) throw new Error('打卡计划格式不正确')
    return {}
  }
  const plans = new Map<string, HabitPlan>()
  for (const [id, value] of Object.entries(data)) {
    if (!id.trim() || !validPlan(value)) {
      if (strict) throw new Error('打卡计划中的目标、重复日期或提醒时间无效')
      continue
    }
    const { target, days, reminder } = value
    plans.set(id, { target, days: [...days].sort((a, b) => a - b), ...(reminder && { reminder }) })
  }
  return Object.fromEntries(plans)
}

export function planFor(plans: HabitPlans, id: string) {
  return Object.prototype.hasOwnProperty.call(plans, id) ? plans[id] : DEFAULT_PLAN
}

export function samePlan(a: HabitPlan, b: HabitPlan) {
  return a.target === b.target && a.reminder === b.reminder && a.days.join() === b.days.join()
}

export function dayLabel(days: number[]) {
  if (days.length === 7) return '每天'
  if (days.join() === WORKDAYS.join()) return '周一至周五'
  if (days.join() === WEEKEND.join()) return '周末'
  return '周' + days.map(day => WEEKDAYS[day - 1]).join('、')
}

export function planLabel(plan: HabitPlan) {
  return `${dayLabel(plan.days)} · ${plan.target} 次${plan.reminder ? ' · ' + plan.reminder + ' 提醒' : ''}`
}

export function weekdayOf(date: string) {
  return new Date(date + 'T12:00:00').getDay() || 7
}

export function nextPlanDay(plan: HabitPlan, day: string) {
  const today = weekdayOf(day)
  const next = plan.days.find(n => n > today) ?? plan.days[0]
  return '周' + WEEKDAYS[next - 1]
}

// Plans have no revision history. This compares actual activity with the current goal only.
export function reviewWeek(plan: HabitPlan, day: string, createdAt: string, counts: ReadonlyMap<string, number>) {
  const start = formatDate(createdAt)
  const days = getLast7Days(day).map(date => {
    const weekday = weekdayOf(date)
    const count = counts.get(date) ?? 0
    const scheduled = date >= start && plan.days.includes(weekday)
    const met = scheduled && count >= plan.target
    const label = date < start ? '未创建' : !scheduled ? '休息' : met ? '达标' : date === day ? '进行中' : '未达标'
    return { date, weekday: WEEKDAYS[weekday - 1], count, scheduled, met, label }
  })
  return { days, planned: days.filter(item => item.scheduled).length, met: days.filter(item => item.met).length }
}

export function localTime(now: Date) {
  return String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0')
}

// Always derive completion from confirmed check-ins so undo and deletion also restore the reminder.
export function todayPlan<T extends { id: string }>(
  habits: readonly T[], plans: HabitPlans, counts: ReadonlyMap<string, number>, day: string, now: string,
) {
  const weekday = weekdayOf(day)
  const scheduled: T[] = []
  const rest: T[] = []
  const completed = new Set<string>()
  const due = new Set<string>()
  for (const habit of habits) {
    const plan = planFor(plans, habit.id)
    if (!plan.days.includes(weekday)) {
      rest.push(habit)
      continue
    }
    scheduled.push(habit)
    if ((counts.get(habit.id) ?? 0) >= plan.target) completed.add(habit.id)
    else if (plan.reminder && plan.reminder <= now) due.add(habit.id)
  }
  return { scheduled, rest, completed, due }
}
