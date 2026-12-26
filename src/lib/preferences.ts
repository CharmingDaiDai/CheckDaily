import { normalizeDashboard, type DashboardPreferences } from './dashboard.ts'
import { normalizePlans, validPlan, type HabitPlan, type HabitPlans } from './habitPlans.ts'

export type Preference = 'dashboard' | 'plans'
const changeEvent = 'checkdaily:preferences'

export function preferenceKey(userId: string, field: Preference) {
  return `checkdaily:${field}:v1:${userId}`
}

export function preferenceValue(userId: string, field: Preference) {
  try {
    return userId ? localStorage.getItem(preferenceKey(userId, field)) : null
  } catch {
    return null
  }
}

export function decodePreference(raw: string | null): unknown {
  if (!raw) return undefined
  try {
    return JSON.parse(raw)
  } catch {
    return undefined
  }
}

// A corrupt local value must not prevent restoring a valid dashboard from a backup.
export function savedDashboard(raw: string | null) {
  const data = decodePreference(raw)
  if (!data || typeof data !== 'object' || Array.isArray(data)) return undefined
  return normalizeDashboard(data)
}

export function restoreDashboard(userId: string, settings: DashboardPreferences) {
  if (!userId) throw new Error('请先登录')
  // Recheck at write time in case the dashboard changed in another tab after preview.
  try {
    if (savedDashboard(localStorage.getItem(preferenceKey(userId, 'dashboard')))) return false
  } catch {
    throw new Error('无法核对本机首页设置，请检查浏览器存储权限。')
  }
  if (!savePreference(userId, 'dashboard', settings)) {
    throw new Error('首页设置未能保存，请检查浏览器存储权限和剩余空间。')
  }
  return true
}

export function readDashboard(raw: string | null) {
  const saved = savedDashboard(raw)
  if (saved) return saved
  try {
    return normalizeDashboard({ compact: localStorage.getItem('dashboard-compact') === 'true' })
  } catch {
    return normalizeDashboard(null)
  }
}

export function savePreference(userId: string, field: Preference, value: unknown): boolean {
  if (!userId) return false
  try {
    localStorage.setItem(preferenceKey(userId, field), JSON.stringify(value))
    window.dispatchEvent(new Event(changeEvent))
    return true
  } catch {
    return false
  }
}

export function subscribePreferences(refresh: () => void) {
  window.addEventListener('storage', refresh)
  window.addEventListener('pageshow', refresh)
  window.addEventListener(changeEvent, refresh)
  return () => {
    window.removeEventListener('storage', refresh)
    window.removeEventListener('pageshow', refresh)
    window.removeEventListener(changeEvent, refresh)
  }
}

export function readPlans(raw: string | null) {
  return normalizePlans(decodePreference(raw))
}

// Read immediately before writing so editing one habit keeps updates to other habits in another tab.
export function saveHabitPlan(userId: string, id: string, plan: HabitPlan) {
  if (!userId || !id || !validPlan(plan)) return false
  try {
    const plans = readPlans(localStorage.getItem(preferenceKey(userId, 'plans')))
    return savePreference(userId, 'plans', { ...plans, [id]: plan })
  } catch {
    return false
  }
}

export function restorePlans(userId: string, incoming: HabitPlans) {
  if (!userId) throw new Error('请先登录')
  let current: HabitPlans
  try {
    current = readPlans(localStorage.getItem(preferenceKey(userId, 'plans')))
  } catch {
    throw new Error('无法核对打卡计划，请检查浏览器存储权限。')
  }
  const merged = { ...incoming, ...current }
  const added = Object.keys(merged).length - Object.keys(current).length
  if (added && !savePreference(userId, 'plans', merged)) {
    throw new Error('打卡计划未能保存，请检查浏览器存储权限和剩余空间。')
  }
  return added
}
