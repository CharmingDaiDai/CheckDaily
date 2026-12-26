import type { QueryClient } from '@tanstack/react-query'

export const checkInQueries = ['checkIns', 'streakCheckIns', 'insights'] as const
export type UserQuery = typeof checkInQueries[number] | 'habits' | 'combos'

// Invalidation alone can reuse an initial in-flight read made before the write.
export async function refreshUserQueries(qc: QueryClient, userId: string, names: readonly UserQuery[]) {
  await Promise.all(names.map(async name => {
    const queryKey = [name, userId]
    await qc.cancelQueries({ queryKey })
    await qc.invalidateQueries({ queryKey })
  }))
}
