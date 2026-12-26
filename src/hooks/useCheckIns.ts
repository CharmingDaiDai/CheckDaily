import { useQuery, useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/store/authStore'
import { formatDate, today } from '@/lib/dates'
import { checkInQueries, refreshUserQueries } from '@/lib/refreshQueries'
import { fetchAllPages } from '@/lib/pagination'
import { dateBounds, fetchStreakRows, mergeCheckIns, type CheckInRange, type StreakRow } from '@/lib/checkInData'
import { toast } from '@/hooks/useToast'
import type { CheckIn, CheckInInsert } from '@/types'

const fields = 'id, habit_id, user_id, checked_at, note, created_at'

export function useCheckIns({ habitId, startDate, endDate }: CheckInRange = {}, enabled = true) {
  const userId = useAuthStore(s => s.user?.id)
  return useQuery({
    queryKey: ['checkIns', userId, habitId, startDate, endDate, Intl.DateTimeFormat().resolvedOptions().timeZone],
    queryFn: async ({ signal }): Promise<CheckIn[]> => {
      if (!userId) return []
      const { from, until } = dateBounds({ startDate, endDate })
      return fetchAllPages<CheckIn>((first, last) => {
        let q = supabase.from('check_ins').select(fields, { count: first === 0 ? 'exact' : undefined })
          .eq('user_id', userId)
        if (habitId) q = q.eq('habit_id', habitId)
        if (from) q = q.gte('checked_at', from)
        if (until) q = q.lt('checked_at', until)
        return q.order('checked_at', { ascending: false }).order('id', { ascending: false })
          .range(first, last).abortSignal(signal)
      })
    },
    enabled: enabled && !!userId,
  })
}

export function useStreakCheckIns(enabled = true) {
  const userId = useAuthStore(s => s.user?.id)
  const day = today()
  return useQuery({
    queryKey: ['streakCheckIns', userId, day],
    queryFn: async ({ signal }) => {
      if (!userId) return []
      return fetchStreakRows(day, (from, to) => supabase.from('check_ins')
        .select('id, habit_id, checked_at', { count: from === 0 ? 'exact' : undefined })
        .eq('user_id', userId)
        .order('checked_at', { ascending: false }).order('id', { ascending: false })
        .range(from, to).abortSignal(signal))
    },
    enabled: enabled && !!userId,
  })
}

type Batch = { habitIds: string[]; checkedAt?: string; note?: string; backdate?: boolean }

async function insertBatch(userId: string | undefined, { habitIds, checkedAt, note }: Batch) {
  if (!userId) throw new Error('请先登录')
  const ids = [...new Set(habitIds)]
  if (!ids.length) return []
  const timestamp = checkedAt ?? new Date().toISOString()
  const { data: owned, error: readError } = await supabase.from('habits').select('id')
    .eq('user_id', userId).eq('archived', false).in('id', ids)
  if (readError) throw readError
  if (owned?.length !== ids.length) throw new Error('有习惯已不可用，请刷新后重试')
  const payload = ids.map(habit_id => ({
    habit_id, user_id: userId, checked_at: timestamp, note: note ?? null,
  }))
  const { data, error } = await supabase.from('check_ins').insert(payload).select(fields)
  if (error) throw error
  if (data.length !== ids.length) throw new Error('请刷新后核对打卡记录')
  return data
}

interface Changes {
  writes?: CheckIn[]
  removed?: string[]
  noteOnly?: boolean
  backdate?: boolean
}

function applyChanges(qc: QueryClient, userId: string | undefined, changes: Changes) {
  if (!userId) return
  const { writes = [], noteOnly, backdate } = changes
  const removed = new Set(changes.removed)
  const records = ['checkIns', userId]
  const streaks = ['streakCheckIns', userId, today()]
  // Stop any pre-write reads, then revalidate only those windows after patching.
  const pending = (noteOnly ? [records] : [records, streaks]).flatMap(queryKey =>
    qc.getQueryCache().findAll({ queryKey, fetchStatus: 'fetching' }))
  for (const query of pending) void qc.cancelQueries({ queryKey: query.queryKey, exact: true })
  for (const query of qc.getQueryCache().findAll({ queryKey: records })) {
    const key = query.queryKey
    if (query.state.isInvalidated) continue
    const [, , habitId, startDate, endDate] = key as readonly (string | undefined)[]
    const old = qc.getQueryData<CheckIn[]>(key)
    if (!old) continue
    const next = mergeCheckIns(old, writes, removed, { habitId, startDate, endDate })
    if (next !== old) qc.setQueryData(key, next, { updatedAt: query.state.dataUpdatedAt })
  }
  if (!noteOnly) {
    void refreshUserQueries(qc, userId, ['insights'])
    const rows = writes.map(({ id, habit_id, checked_at }) => ({ id, habit_id, checked_at }))
    const state = qc.getQueryState(streaks)
    if (state && !state.isInvalidated) {
      qc.setQueryData<StreakRow[]>(streaks, old => old && mergeCheckIns(old, rows, removed), { updatedAt: state.dataUpdatedAt })
    }
    // Filling a gap can connect a streak to an earlier, not yet fetched window.
    if (backdate) void qc.invalidateQueries({ queryKey: streaks })
  }
  for (const query of pending) {
    if (backdate && query.queryKey[0] === 'streakCheckIns') continue
    void qc.invalidateQueries({ queryKey: query.queryKey, exact: true })
  }
}

async function reconcile(qc: QueryClient, userId?: string) {
  if (!userId) return
  await refreshUserQueries(qc, userId, checkInQueries)
}

export function useCheckIn() {
  const userId = useAuthStore(s => s.user?.id)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: Omit<CheckInInsert, 'user_id'>): Promise<CheckIn> => {
      const [row] = await insertBatch(userId, {
        habitIds: [payload.habit_id], checkedAt: payload.checked_at, note: payload.note ?? undefined,
      })
      return row
    },
    onSuccess: row => applyChanges(qc, userId, { writes: [row], backdate: formatDate(row.checked_at) !== today() }),
    onError: async () => {
      toast.error('打卡未确认，请核对记录后重试')
      await reconcile(qc, userId)
    },
  })
}

export function useCheckInCombo() {
  const userId = useAuthStore(s => s.user?.id)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (params: Batch) => insertBatch(userId, params),
    onSuccess: (writes, params) => applyChanges(qc, userId, { writes, backdate: params.backdate }),
    onError: async (_, params) => {
      toast.error(params.backdate ? '补卡未确认，请核对后重试' : '组合打卡未确认，请核对后重试')
      await reconcile(qc, userId)
    },
  })
}

export function useUpdateCheckIn() {
  const userId = useAuthStore(s => s.user?.id)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, note }: { id: string; note: string | null }): Promise<CheckIn> => {
      if (!userId) throw new Error('请先登录')
      const { data, error } = await supabase.from('check_ins').update({ note })
        .eq('user_id', userId).eq('id', id).select(fields).single()
      if (error) throw error
      return data
    },
    onSuccess: row => applyChanges(qc, userId, { writes: [row], noteOnly: true }),
    onError: () => toast.error('备注保存失败，请稍后重试'),
  })
}

export function useDeleteCheckIn() {
  const userId = useAuthStore(s => s.user?.id)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string | string[]) => {
      if (!userId) throw new Error('请先登录')
      const ids = Array.isArray(id) ? id : [id]
      if (ids.length) {
        const { error } = await supabase.from('check_ins').delete().eq('user_id', userId).in('id', ids)
        if (error) throw error
      }
    },
    onSuccess: (_, id) => applyChanges(qc, userId, { removed: Array.isArray(id) ? id : [id] }),
    onError: async () => {
      toast.error('删除未确认，请核对记录后重试')
      await reconcile(qc, userId)
    },
  })
}
