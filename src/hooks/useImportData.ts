import { useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/store/authStore'
import { toast } from '@/hooks/useToast'
import { BACKUP_VERSION, importSummary, parseExportPayload, type ImportPlan, type ExportPayload } from '@/lib/backup'
import { preferenceValue, readPlans, restoreDashboard, restorePlans, savedDashboard } from '@/lib/preferences'
import { checkInQueries, refreshUserQueries, type UserQuery } from '@/lib/refreshQueries'
import { fetchAllPages } from '@/lib/pagination'

export async function readBackup(userId: string): Promise<ExportPayload> {
  const [habits, checkIns, combos] = await Promise.all([
    fetchAllPages((from, to) => supabase.from('habits')
      .select('id, name, color, icon, archived, created_at', { count: 'exact' }).eq('user_id', userId)
      .order('created_at').order('id').range(from, to)),
    fetchAllPages((from, to) => supabase.from('check_ins')
      .select('id, habit_id, checked_at, note, created_at', { count: 'exact' }).eq('user_id', userId)
      .order('checked_at').order('id').range(from, to)),
    fetchAllPages((from, to) => supabase.from('habit_combos')
      .select('id, name, icon, color, habit_ids, created_at', { count: 'exact' }).eq('user_id', userId)
      .order('created_at').order('id').range(from, to)),
  ])
  if (userId !== useAuthStore.getState().user?.id) throw new Error('登录账户已变更，请重新操作')
  const dashboard = savedDashboard(preferenceValue(userId, 'dashboard'))
  const plans = readPlans(preferenceValue(userId, 'plans'))
  return parseExportPayload({ dashboard, plans, version: BACKUP_VERSION, exportedAt: new Date().toISOString(), habits, checkIns, combos })
}

async function insertBatches<T>(
  userId: string, rows: T[], label: string,
  insert: (items: Array<T & { user_id: string }>) => PromiseLike<{ error: unknown }>,
) {
  const size = 500
  for (let offset = 0; offset < rows.length; offset += size) {
    if (userId !== useAuthStore.getState().user?.id) throw new Error('登录账户已变更，请重新操作')
    const chunk = rows.slice(offset, offset + size).map(row => ({ ...row, user_id: userId }))
    const { error } = await insert(chunk)
    if (error) throw new Error(`${label}导入中断，已确认写入 ${offset} / ${rows.length} 条${label}。`)
  }
}

export function useImportData() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (plan: ImportPlan) => {
      const { userId, habits, combos, checkIns } = plan
      try {
        // Append only. If another device wins a race, refresh the preview before retrying.
        await insertBatches(userId, habits, '习惯', rows => supabase.from('habits').insert(rows, { defaultToNull: false }))
        await insertBatches(userId, combos, '组合', rows => supabase.from('habit_combos').insert(rows, { defaultToNull: false }))
        await insertBatches(userId, checkIns, '打卡记录', rows => supabase.from('check_ins').insert(rows, { defaultToNull: false }))
        if (userId !== useAuthStore.getState().user?.id) throw new Error('登录账户已变更，请重新核对')
        const restored = plan.dashboard ? restoreDashboard(userId, plan.dashboard) : false
        const restoredPlans = plan.plans ? restorePlans(userId, plan.plans) : 0
        return importSummary(plan, restored, restoredPlans)
      } finally {
        // A failed request can still follow successful batches.
        const keys: UserQuery[] = []
        if (habits.length) keys.push('habits')
        if (combos.length) keys.push('combos')
        if (checkIns.length) keys.push(...checkInQueries)
        void refreshUserQueries(qc, userId, keys)
      }
    },
    onSuccess: message => toast.success(message, { duration: 6000 }),
  })
}
