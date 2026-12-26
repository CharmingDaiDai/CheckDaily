import { useEffect, useState } from 'react'
import { today } from '@/lib/utils'

// A standalone PWA may be suspended overnight without a route change.
export function useLocalDay() {
  const [day, setDay] = useState(today)
  useEffect(() => {
    let timer: number
    const refresh = () => {
      window.clearTimeout(timer)
      setDay(today())
      const next = new Date()
      next.setHours(24, 0, 0, 50)
      timer = window.setTimeout(refresh, next.getTime() - Date.now())
    }
    refresh()
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('pageshow', refresh)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('pageshow', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])
  return day
}
