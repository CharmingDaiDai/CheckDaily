export type LoadPage<T> = (from: number, to: number, checkTotal: boolean) => PromiseLike<{
  data: T[] | null
  error: unknown
  count?: number | null
}>

/** Supply a stable order ending in a unique key. Server row limits may be smaller than pageSize. */
export async function forEachPage<T>(load: LoadPage<T>, consume: (page: T[]) => void, pageSize = 1000) {
  if (!Number.isSafeInteger(pageSize) || pageSize <= 0) throw new RangeError('无效的分页大小')
  let offset = 0
  let limit = pageSize
  let total: number | undefined
  while (total === undefined || offset < total) {
    // Request exact counts on the first and expected final page, even with a lower server cap.
    const checkTotal = total === undefined || offset + limit >= total
    const { data, error, count } = await load(offset, offset + pageSize - 1, checkTotal)
    if (error) throw error
    if (count != null) {
      if (total !== undefined && count !== total) throw new Error('读取时数据发生变化，请重试')
      total = count
    }
    if (!data) throw new Error('未能读取数据，请重试')
    if (!data.length) {
      if (total !== undefined && offset < total) throw new Error('数据读取不完整，请重试')
      break
    }
    limit = Math.min(limit, data.length)
    offset += data.length
    if (total !== undefined && offset > total) throw new Error('读取时数据发生变化，请重试')
    consume(data)
  }
}

export async function fetchAllPages<T>(load: LoadPage<T>, pageSize = 1000): Promise<T[]> {
  const rows: T[] = []
  await forEachPage(load, page => rows.push(...page), pageSize)
  return rows
}
