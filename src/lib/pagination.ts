type LoadPage<T> = (from: number, to: number) => PromiseLike<{
  data: T[] | null
  error: unknown
  count?: number | null
}>

/** Supply a stable order ending in a unique key. Server row limits may be smaller than pageSize. */
export async function fetchAllPages<T>(load: LoadPage<T>, pageSize = 1000): Promise<T[]> {
  if (!Number.isSafeInteger(pageSize) || pageSize <= 0) throw new RangeError('无效的分页大小')
  const rows: T[] = []
  let total: number | undefined
  while (total === undefined || rows.length < total) {
    const { data, error, count } = await load(rows.length, rows.length + pageSize - 1)
    if (error) throw error
    if (count != null) {
      if (total !== undefined && count !== total) throw new Error('读取时数据发生变化，请重试')
      total = count
    }
    if (!data) throw new Error('未能读取数据，请重试')
    if (!data.length) {
      if (total !== undefined && rows.length < total) throw new Error('数据读取不完整，请重试')
      break
    }
    rows.push(...data)
    if (total !== undefined && rows.length > total) throw new Error('读取时数据发生变化，请重试')
  }
  return rows
}
