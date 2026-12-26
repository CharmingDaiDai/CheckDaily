import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { useAuthStore } from '@/store/authStore'
import { localTime, type HabitPlan } from '@/lib/habitPlans'
import { preferenceValue, readPlans, saveHabitPlan, subscribePreferences } from '@/lib/preferences'

export function useHabitPlans() {
  const userId = useAuthStore(state => state.user?.id) ?? ''
  const raw = useSyncExternalStore(subscribePreferences, () => preferenceValue(userId, 'plans'))
  const plans = useMemo(() => readPlans(raw), [raw])

  function save(id: string, plan: HabitPlan) {
    return userId === useAuthStore.getState().user?.id && saveHabitPlan(userId, id, plan)
  }
  return { plans, save }
}

export function useReminderClock(enabled: boolean) {
  const [time, setTime] = useState(() => localTime(new Date()))
  useEffect(() => {
    if (!enabled) return
    let timer: number
    function update() {
      window.clearTimeout(timer)
      if (document.hidden) return
      const now = new Date()
      setTime(localTime(now))
      timer = window.setTimeout(update, 60050 - now.getSeconds() * 1000 - now.getMilliseconds())
    }
    update()
    document.addEventListener('visibilitychange', update)
    window.addEventListener('pageshow', update)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', update)
      window.removeEventListener('pageshow', update)
    }
  }, [enabled])
  return time
}
