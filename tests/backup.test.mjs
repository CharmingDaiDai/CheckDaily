import test from 'node:test'
import assert from 'node:assert/strict'
import { parseExportPayload, planImport } from '../src/lib/backup.ts'

const empty = parseExportPayload({ habits: [], checkIns: [] })
const archive = {
  version: 2,
  exportedAt: '2026-04-30T16:00:00.000Z',
  habits: [
    { id: 'h1', name: '训练', user_id: 'old', icon: '🏃‍♂️', archived: true },
    { id: 'h2', name: '训练', icon: 'training' },
  ],
  combos: [{ id: 'g1', name: '晨间', habit_ids: ['h2', 'h1'] }],
  checkIns: [
    { id: 'a', habit_id: 'h1', checked_at: '2026-04-30T08:20:00.004321+08:00', note: '晨间' },
    { id: 'b', habit_id: 'h1', checked_at: '2026-04-30T08:20:00.004321+08:00', note: '晨间' },
    { id: 'c', habit_id: 'h2', checked_at: '2026-04-30T08:20:00.004321+08:00', user_id: 'old' },
  ],
}

test('round trip preserves separate same-name habits, archived membership, emoji and simultaneous events', async () => {
  const source = parseExportPayload(archive)
  assert.equal(JSON.stringify(source).includes('user_id'), false)
  const plan = await planImport('user', source, empty)
  assert.equal(plan.habits.length, 2)
  assert.equal(plan.sameNameCount, 1)
  assert.equal(plan.habits[0].icon, '🏃‍♂️')
  assert.equal(plan.habits[0].archived, true)
  const [first, second] = plan.habits.map(row => row.id)
  assert.notEqual(first, second)
  assert.deepEqual(plan.combos[0].habit_ids, [second, first])
  assert.deepEqual(plan.checkIns.map(row => row.habit_id), [first, first, second])
  assert.equal(new Set(plan.checkIns.map(row => row.id)).size, 3)
  const retry = await planImport('user', source, parseExportPayload(plan))
  assert.deepEqual([retry.habits, retry.combos, retry.checkIns], [[], [], []])
})

test('same IDs win over edits, new same-name habits stay separate and account IDs are scoped', async () => {
  const source = parseExportPayload(archive)
  const current = parseExportPayload({
    habits: [{ id: 'h1', name: '已改名' }, { id: 'h3', name: '训练' }],
    checkIns: [{ ...archive.checkIns[0], note: '最新备注' }],
  })
  const plan = await planImport('user', source, current)
  assert.equal(plan.habits.length, 1)
  assert.equal(plan.sameNameCount, 1)
  assert.notEqual(plan.habits[0].id, 'h3')
  assert.equal(plan.checkIns.length, 2)
  assert.equal(plan.checkIns[0].habit_id, 'h1')
  const other = await planImport('other', source, current)
  assert.notEqual(other.habits[0].id, plan.habits[0].id)
})

test('legacy records without IDs match by exact instant, habit and note, one occurrence at a time', async () => {
  const row = { habit_id: 'h1', checked_at: '2026-04-30T08:20:00.004321+08:00', note: '晨间' }
  const habits = [archive.habits[0]]
  const source = parseExportPayload({ habits, check_ins: [row, row, row] })
  assert.equal(source.version, 1)
  assert.deepEqual(source.combos, [])
  const current = parseExportPayload({
    habits, checkIns: [
      { ...row, id: 'a', checked_at: '2026-04-30T00:20:00.004321Z' },
      { ...row, id: 'b', checked_at: '2026-04-30T00:20:00.004320Z' },
      { ...row, id: 'c', note: '不同备注' },
    ],
  })
  const plan = await planImport('user', source, current)
  assert.equal(plan.checkIns.length, 2)
  current.checkIns.push(plan.checkIns[0])
  const retry = await planImport('user', source, current)
  assert.deepEqual(retry.checkIns, [plan.checkIns[1]])
  current.checkIns.push(...retry.checkIns)
  assert.deepEqual((await planImport('user', source, current)).checkIns, [])
})

test('recovering a partial multi-batch import adds only uncommitted records', async () => {
  const source = parseExportPayload({
    ...archive,
    checkIns: Array.from({ length: 1105 }, (_, i) => ({ ...archive.checkIns[0], id: String(i) })),
  })
  const plan = await planImport('user', source, empty)
  const current = parseExportPayload({ ...plan, checkIns: plan.checkIns.slice(0, 1000) })
  const retry = await planImport('user', source, current)
  assert.deepEqual(retry.habits, [])
  assert.deepEqual(retry.combos, [])
  assert.deepEqual(retry.checkIns, plan.checkIns.slice(1000))
})

test('keep combos with stale members and count missing references for the preview', async () => {
  const source = parseExportPayload({ ...archive, combos: [{ ...archive.combos[0], habit_ids: ['missing', 'h1'] }] })
  const plan = await planImport('user', source, empty)
  assert.equal(plan.unavailableMembers, 1)
  assert.deepEqual(plan.combos[0].habit_ids, [plan.habits[0].id])
})

test('reject unsupported versions, orphan check-ins and malformed rows before writing', () => {
  assert.throws(() => parseExportPayload({ ...archive, version: 999 }), /版本/)
  assert.throws(() => parseExportPayload({ ...archive, combos: undefined }), /组合/)
  assert.throws(() => parseExportPayload({ ...archive, combos: [{ ...archive.combos[0], habit_ids: [null] }] }), /成员标识/)
  assert.throws(() => parseExportPayload({ ...archive, habits: [archive.habits[0], archive.habits[0]] }), /重复/)
  assert.throws(() => parseExportPayload({ ...archive, checkIns: [archive.checkIns[0], archive.checkIns[0]] }), /重复/)
  assert.throws(() => parseExportPayload({ ...archive, checkIns: [{ ...archive.checkIns[0], habit_id: 'missing' }] }), /习惯/)
  assert.throws(() => parseExportPayload({ ...archive, checkIns: [{ ...archive.checkIns[0], checked_at: '2026-02-30' }] }), /时间/)
  assert.throws(() => parseExportPayload({ ...archive, habits: [null] }), /习惯/)
})
