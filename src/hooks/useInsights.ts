import { useQuery } from '@tanstack/react-query'
import { localMidnight } from '@/lib/checkInData'
import { shiftDay } from '@/lib/dates'
import { fetchHistory } from '@/lib/insights'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/store/authStore'

export function useInsights(day: string) {
  const userId = useAuthStore(s => s.user?.id)
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
  return useQuery({
    queryKey: ['insights', userId, day, zone],
    enabled: !!userId,
    queryFn: ({ signal }) => {
      if (!userId) throw new Error('请先登录')
      const until = localMidnight(shiftDay(day, 1))
      return fetchHistory(day, (from, to, checkTotal) => supabase.from('check_ins')
        .select('habit_id, checked_at', { count: checkTotal ? 'exact' : undefined })
        .eq('user_id', userId).lt('checked_at', until)
        .order('checked_at').order('id').range(from, to).abortSignal(signal))
    },
  })
}
