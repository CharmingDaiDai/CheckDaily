import test from 'node:test'
import assert from 'node:assert/strict'
import { refreshUserQueries, checkInQueries } from '../src/lib/refreshQueries.ts'
import { fetchAllPages } from '../src/lib/pagination.ts'
import { dateBounds, fetchStreakRows, mergeCheckIns } from '../src/lib/checkInData.ts'
import { localNoonIso, shiftDay } from '../src/lib/dates.ts'
import { summarizeStreaks } from '../src/lib/stats.ts'

const day = '2026-01-02'
const row = (id, habit_id, offset) => ({ id, habit_id, checked_at: localNoonIso(shiftDay(day, offset)) })

test('pagination follows the actual server limit, stops at the reported total and rejects partial results', async () => {
  const entries = Array.from({length: 2421}, (_, id) => id)
  let pages = 0
  assert.deepEqual(await fetchAllPages(async (from, to) => {
    pages++
    return {data: entries.slice(from, Math.min(to+1, from+700)), count: from ? null : entries.length, error: null}
  }), entries)
  assert.equal(pages, 4)
  await assert.rejects(fetchAllPages(async first => ({ data: first ? [] : [1], count: 4, error: null })), /不完整/)
  await assert.rejects(fetchAllPages(async first => ({ data: [1], count: first ? 3 : 4, error: null })), /变化/)
  await assert.rejects(fetchAllPages(async first => ({ data: [1], error: first ? new Error('failed') : null })), /failed/)
})

test('the aggregate streak can continue across a year and multiple pages of different habits', async () => {
  const history = [row('4','a',0),row('3','a',0),row('2','b',-1),row('1','a',-2),row('0','a',-4)]
  const rows = await fetchStreakRows(day, async (from,to) => ({
    data:history.slice(from,to+1), count: history.length, error:null,
  }), 2)
  assert.equal(rows.length,4)
  const summary = summarizeStreaks(rows,day)
  assert.equal(summary.streak,3)
  assert.equal(summary.streakByHabit.get('a'),1)
  assert.equal(summary.streakByHabit.get('b'),1)
})

test('streak scanning allows an unfinished today and stops on the first gap', async () => {
  const history = [row('b','a',-1),row('a','a',-3),row('old','a',-5)]
  let calls = 0
  const rows = await fetchStreakRows(day, async from => {
    calls++
    return { data:[history[from]], error:null }
  },1)
  assert.deepEqual(rows,[history[0]])
  assert.equal(calls,2)
})

test('writing and undoing a batch only changes matching dates and habits without duplicates', () => {
  const old = [row('9','a',0),row('6','a',-2)]
  const batch = [row('7','a',-1),row('8','b',-1)]
  assert.equal(mergeCheckIns(old,batch,new Set(),{startDate:day}),old)
  const merged = mergeCheckIns(old,batch,new Set(),{habitId:'a'})
  assert.deepEqual(merged,[old[0],batch[0],old[1]])
  assert.deepEqual(mergeCheckIns(merged,batch,new Set(),{habitId:'a'}),merged)
  assert.deepEqual(mergeCheckIns(merged,[],new Set(['7','8'])),old)
  const updated = { ...old[1],note:'更新备注' }
  assert.deepEqual(mergeCheckIns(old,[updated],new Set()),[old[0],updated])
})

test('local date windows use the next midnight even on DST days', () => {
  for (const startDate of ['2026-03-08','2026-11-01','2024-02-29','2025-12-31']) {
    const {from,until} = dateBounds({startDate, endDate:startDate})
    assert.equal(from,new Date(startDate+'T00:00:00').toISOString())
    assert.equal(until,new Date(shiftDay(startDate,1)+'T00:00:00').toISOString())
  }
})

test('a truncated streak page reports an error instead of shortening the streak', async () => {
  await assert.rejects(fetchStreakRows(day, async offset => ({
    data: offset ? [] : [row('a', 'a', -1)], count: offset ? null : 10, error: null,
  })), /不完整/)
})

test('a write cancels stale reads before refreshing only the affected account and query families', async () => {
  const calls = []
  const client = {
    cancelQueries: async ({ queryKey }) => {
      await Promise.resolve()
      calls.push(['cancel', ...queryKey])
    },
    invalidateQueries: async ({ queryKey }) => calls.push(['invalidate', ...queryKey]),
  }
  await refreshUserQueries(client, 'a', ['insights'])
  assert.deepEqual(calls, [['cancel', 'insights', 'a'], ['invalidate', 'insights', 'a']])
  calls.length = 0
  await refreshUserQueries(client, 'b', checkInQueries)
  assert.deepEqual(calls.filter(([action]) => action === 'invalidate'), [
    ['invalidate', 'checkIns', 'b'], ['invalidate', 'streakCheckIns', 'b'], ['invalidate', 'insights', 'b'],
  ])
})
