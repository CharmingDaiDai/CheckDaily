import { normalizeDashboard, type DashboardPreferences } from './dashboard.ts'
import { normalizePlans, type HabitPlans } from './habitPlans.ts'
import type { Habit, HabitCombo, CheckIn } from './database.types'

export const BACKUP_VERSION = 2

type BackupHabit = Omit<Habit, 'user_id' | 'created_at'> & { created_at?: string }
type BackupCombo = Omit<HabitCombo, 'user_id' | 'created_at'> & { created_at?: string }
type BackupCheckIn = Omit<CheckIn, 'id' | 'user_id' | 'created_at'> & { id?: string; created_at?: string }

export interface ExportPayload {
  version: number
  exportedAt?: string
  habits: BackupHabit[]
  dashboard?: DashboardPreferences
  plans?: HabitPlans
  combos: BackupCombo[]
  checkIns: BackupCheckIn[]
}

export interface ImportPlan {
  userId: string
  habits: BackupHabit[]
  dashboard?: DashboardPreferences
  plans?: HabitPlans
  combos: BackupCombo[]
  checkIns: BackupCheckIn[]
  sameNameCount: number
  unavailableMembers: number
}

function record(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`${label}格式不正确`)
  return value as Record<string, unknown>
}

function text(value: unknown, label: string): string {
  if (typeof value !== 'string' || !value.trim() || value.includes('\0')) throw new Error(`${label}无效`)
  return value
}

function timestamp(value: unknown, label: string): string {
  const time = text(value, label)
  const date = time.slice(0, 10)
  if (!/^\d{4}-\d\d-\d\d(?:[T ]|$)/.test(time) || !Number.isFinite(Date.parse(time))
    || new Date(date).toISOString().slice(0, 10) !== date) {
    throw new Error(`${label}无效`)
  }
  return time
}

function parseRows<T extends { id?: string }>(
  value: unknown, label: string, parse: (row: Record<string, unknown>, at: string) => T,
) {
  if (!Array.isArray(value)) throw new Error(`缺少有效的${label}列表`)
  const seen = new Set<string>()
  return value.map((entry, index) => {
    const at = `第 ${index + 1} 条${label}`
    const row = parse(record(entry, at), at)
    if (row.id && seen.has(row.id)) throw new Error(`${at}的标识重复，请检查备份文件`)
    if (row.id) seen.add(row.id)
    return row
  })
}

function parseItem(row: Record<string, unknown>, at: string, fallback: string) {
  return {
    id: text(row.id, at + '的标识'),
    name: text(row.name, at + '的名称'),
    icon: text(row.icon ?? fallback, at + '的图标'),
    color: text(row.color ?? '#f97316', at + '的颜色'),
    created_at: row.created_at == null ? undefined : timestamp(row.created_at, at + '的创建时间'),
  }
}

// Legacy exports included user_id on every row. Only accept fields that can be restored.
export function parseExportPayload(raw: unknown): ExportPayload {
  const root = record(raw, '备份文件')
  const version = root.version ?? 1
  if (version !== 1 && version !== BACKUP_VERSION) throw new Error('不支持该备份版本，请检查文件或更新应用')
  const habits = parseRows(root.habits, '习惯', (row, at) => {
    if (row.archived != null && typeof row.archived !== 'boolean') throw new Error(at + '的归档状态无效')
    return { ...parseItem(row, at, 'target'), archived: row.archived === true }
  })
  const habitIds = new Set(habits.map(row => row.id))
  const combos = parseRows(root.combos ?? root.habit_combos ?? (version === 1 ? [] : undefined), '组合', (row, at) => {
    if (!Array.isArray(row.habit_ids)) throw new Error(at + '的成员列表无效')
    const members = row.habit_ids.map(id => text(id, at + '的成员标识'))
    return { ...parseItem(row, at, 'combo'), habit_ids: members }
  })
  const checkIns = parseRows(root.checkIns ?? root.check_ins, '打卡记录', (row, at) => {
    const habit_id = text(row.habit_id, at + '的习惯标识')
    if (!habitIds.has(habit_id)) throw new Error(at + '所属的习惯不在备份中')
    if (row.note != null && (typeof row.note !== 'string' || row.note.includes('\0'))) throw new Error(at + '的备注无效')
    return {
      id: row.id == null ? undefined : text(row.id, at + '的标识'),
      habit_id,
      checked_at: timestamp(row.checked_at, at + '的时间'),
      note: row.note ?? null,
      created_at: row.created_at == null ? undefined : timestamp(row.created_at, at + '的创建时间'),
    }
  })
  const exportedAt = root.exportedAt == null ? undefined : timestamp(root.exportedAt, '备份时间')
  const dashboard = root.dashboard == null ? undefined : normalizeDashboard(record(root.dashboard, '首页偏好'))
  if (dashboard) {
    dashboard.order = dashboard.order.filter(id => habitIds.has(id))
    dashboard.groups = Object.fromEntries(Object.entries(dashboard.groups).filter(([id]) => habitIds.has(id)))
  }
  const plans = root.plans == null ? {} : normalizePlans(root.plans, true)
  const valid = Object.entries(plans).filter(([id]) => habitIds.has(id))
  return {
    version, exportedAt, habits, combos, checkIns, dashboard,
    ...(valid.length ? { plans: Object.fromEntries(valid) } : {}),
  }
}

export function importSummary(plan: ImportPlan, dashboardRestored: boolean, restoredPlans = 0) {
  const parts: string[] = []
  if (plan.habits.length) parts.push(`${plan.habits.length} 项习惯`)
  if (plan.combos.length) parts.push(`${plan.combos.length} 个组合`)
  if (plan.checkIns.length) parts.push(`${plan.checkIns.length} 条打卡记录`)
  if (restoredPlans) parts.push(`${restoredPlans} 项打卡计划`)
  const retainedPlans = Object.keys(plan.plans ?? {}).length - restoredPlans
  if (dashboardRestored && !parts.length && !retainedPlans) return '已恢复本机首页设置'
  if (dashboardRestored) parts.push('本机首页设置')
  const messages = []
  if (parts.length) messages.push('已恢复 ' + parts.join('、'))
  if (plan.dashboard && !dashboardRestored) messages.push('已保留当前首页设置')
  if (retainedPlans > 0) messages.push(`已保留 ${retainedPlans} 项本机计划`)
  return messages.join('，') || '没有需要恢复的新数据'
}

// Deterministic, account-scoped UUIDs let a retry find committed rows even after
// a lost response. Source IDs may belong to another account in the same database.
async function importId(userId: string, kind: string, source: string) {
  if (!globalThis.crypto?.subtle) throw new Error('此浏览器无法生成恢复标识，请使用 HTTPS 或本机地址打开应用')
  const input = new TextEncoder().encode(JSON.stringify(['CheckDaily', userId, kind, source]))
  const digest = await crypto.subtle.digest('SHA-256', input)
  const bytes = new Uint8Array(digest, 0, 16)
  bytes[6] = 0x80 | (bytes[6] & 0x0f)
  bytes[8] = 0x80 | (bytes[8] & 0x3f)
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-')
}

function checkInKey(row: BackupCheckIn) {
  // Supabase returns up to six fractional digits. Date.parse alone discards the last three.
  const micros = (row.checked_at.match(/\.(\d+)/)?.[1] ?? '').padEnd(6, '0').slice(3, 6)
  return JSON.stringify([row.habit_id, Date.parse(row.checked_at), micros, row.note])
}

export async function planImport(userId: string, source: ExportPayload, current: ExportPayload): Promise<ImportPlan> {
  const plan: ImportPlan = { userId, habits: [], checkIns: [], combos: [], sameNameCount: 0, unavailableMembers: 0 }
  const habitMap = new Map<string, string>()
  const names = new Set(current.habits.map(row => row.name.trim()))
  const habitIds = new Set(current.habits.map(row => row.id))
  for (const habit of source.habits) {
    const id = habitIds.has(habit.id) ? habit.id : await importId(userId, 'habit', habit.id)
    habitMap.set(habit.id, id)
    if (habitIds.has(id)) continue
    if (names.has(habit.name.trim())) plan.sameNameCount++
    names.add(habit.name.trim())
    plan.habits.push({ ...habit, id })
  }
  if (source.dashboard && !current.dashboard) {
    const { order, groups } = source.dashboard
    plan.dashboard = {
      ...source.dashboard,
      order: order.flatMap(key => habitMap.get(key) ?? []),
      groups: Object.fromEntries(Object.entries(groups)
        .filter(([key]) => habitMap.has(key)).map(([key, name]) => [habitMap.get(key)!, name])),
    }
  }
  if (source.plans) {
    const missing = new Map<string, HabitPlans[string]>()
    for (const [key, value] of Object.entries(source.plans)) {
      const id = habitMap.get(key)
      if (id && !current.plans?.[id]) missing.set(id, value)
    }
    if (missing.size) plan.plans = Object.fromEntries(missing)
  }
  const comboIds = new Set(current.combos.map(row => row.id))
  for (const combo of source.combos) {
    if (comboIds.has(combo.id)) continue
    const id = await importId(userId, 'combo', combo.id)
    if (comboIds.has(id)) continue
    // The database stores member IDs as an array, so a deleted habit may leave
    // a stale reference. Keep the combo, never link an unrelated account's ID.
    const habit_ids = combo.habit_ids.flatMap(key => habitMap.get(key) ?? [])
    plan.unavailableMembers += combo.habit_ids.length - habit_ids.length
    plan.combos.push({ ...combo, id, habit_ids })
  }

  const existing = new Set(current.checkIns.map(row => row.id))
  const legacy = new Map<string, number>()
  const unmatched: BackupCheckIn[] = []
  // Bound concurrent Web Crypto work when restoring years of history.
  for (let offset = 0; offset < source.checkIns.length; offset += 500) {
    const batch = source.checkIns.slice(offset, offset + 500)
    const mapped = await Promise.all(batch.map(async row => {
      const item = { ...row, habit_id: habitMap.get(row.habit_id)! }
      if (row.id) {
        const id = existing.has(row.id) ? row.id : await importId(userId, 'checkIn', row.id)
        return { ...item, id }
      }
      const key = checkInKey(item)
      const index = legacy.get(key) ?? 0
      legacy.set(key, index + 1)
      return { ...item, id: await importId(userId, 'legacy', key + index) }
    }))
    mapped.forEach((item, index) => {
      if (existing.delete(item.id)) return
      if (batch[index].id) plan.checkIns.push(item)
      else unmatched.push(item)
    })
  }

  // ID-less legacy files can have multiple genuine check-ins with exactly the
  // same time and note. Match existing occurrences one-for-one, never as a Set.
  if (unmatched.length) {
    const remaining = new Map<string, number>()
    for (const row of current.checkIns) {
      if (!existing.has(row.id)) continue
      const key = checkInKey(row)
      remaining.set(key, (remaining.get(key) ?? 0) + 1)
    }
    for (const item of unmatched) {
      const key = checkInKey(item)
      const count = remaining.get(key) ?? 0
      if (count > 0) remaining.set(key, count - 1)
      else plan.checkIns.push(item)
    }
  }
  return plan
}
