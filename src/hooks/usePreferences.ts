import { useMemo, useSyncExternalStore } from 'react'
import { useAuthStore } from '@/store/authStore'
import { preferenceValue, readDashboard, savePreference, subscribePreferences, type Preference } from '@/lib/preferences'
import type { DashboardPreferences } from '@/lib/dashboard'
import { toast } from './useToast'

function usePreference<T>(field: Preference, parse: (raw: string | null) => T): [T, (next: T) => boolean] {
  const userId = useAuthStore(state => state.user?.id) ?? ''
  const raw = useSyncExternalStore(subscribePreferences, () => preferenceValue(userId, field))
  const value = useMemo(() => parse(raw), [raw, parse])
  function save(next: T) {
    if (userId !== useAuthStore.getState().user?.id || !savePreference(userId, field, next)) {
      toast.error('无法保存本机设置，请检查登录状态和浏览器存储空间')
      return false
    }
    return true
  }
  return [value, save]
}

export function useDashboardPreferences() {
  return usePreference<DashboardPreferences>('dashboard', readDashboard)
}
