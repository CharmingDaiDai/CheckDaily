import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { fetchAllPages } from '@/lib/pagination'
import { supabase } from '@/lib/supabase'
import type { HabitCombo, HabitComboInsert, HabitComboUpdate } from '@/types'
import { toast } from '@/hooks/useToast'
import { useAuthStore } from '@/store/authStore'

export function useCombos() {
  const user = useAuthStore((s) => s.user)

  return useQuery({
    queryKey: ['combos', user?.id],
    queryFn: async ({ signal }): Promise<HabitCombo[]> => {
      if (!user) return []
      return fetchAllPages<HabitCombo>((from, to) => supabase.from('habit_combos')
        .select('id, user_id, name, color, icon, habit_ids, created_at', { count: from === 0 ? 'exact' : undefined }).eq('user_id', user.id)
        .order('created_at').order('id').range(from, to).abortSignal(signal))
    },
    enabled: !!user,
  })
}

export function useCreateCombo() {
  const qc = useQueryClient()
  const user = useAuthStore((s) => s.user)

  return useMutation({
    mutationFn: async (payload: Omit<HabitComboInsert, 'user_id'>) => {
      if (!user) throw new Error('Not logged in')
      const { data, error } = await supabase
        .from('habit_combos')
        .insert({ ...payload, user_id: user.id })
        .select()
        .single()

      if (error) throw new Error(error.message)
      return data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['combos'] })
      toast.success('已创建组合')
    },
    onError: (err) => toast.error(`创建失败: ${err.message}`),
  })
}

export function useUpdateCombo() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: HabitComboUpdate & { id: string }) => {
      const { id, ...updates } = payload
      const { data, error } = await supabase
        .from('habit_combos')
        .update(updates)
        .eq('id', id)
        .select()
        .single()

      if (error) throw new Error(error.message)
      return data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['combos'] })
      toast.success('组合已更新')
    },
    onError: (err) => toast.error(`更新失败: ${err.message}`),
  })
}

export function useDeleteCombo() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('habit_combos').delete().eq('id', id)
      if (error) throw new Error(error.message)
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['combos'] })
      toast.success('组合已删除')
    },
    onError: (err) => toast.error(`删除失败: ${err.message}`),
  })
}
