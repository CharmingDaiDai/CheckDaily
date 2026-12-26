import test from 'node:test'
import assert from 'node:assert/strict'
import { importSummary, parseExportPayload, planImport } from '../src/lib/backup.ts'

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

test('dashboard preferences remap across accounts without overwriting existing settings', async () => {
  const dashboard = { sort: 'custom', order: ['h2','deleted','h1'], grouped: true, groups: { h2:'锻炼', missing:'跳过' } }
  const source = parseExportPayload({ ...archive, dashboard })
  const first = await planImport('other', source, empty)
  const [a,b] = first.habits
  assert.deepEqual(first.dashboard.order, [b.id, a.id])
  assert.deepEqual(first.dashboard.groups, { [b.id]:'锻炼' })
  assert.equal((await planImport('other', source, parseExportPayload(first))).dashboard, undefined)
})

test('backup omits stale group names, rejects invalid settings and summarizes settings-only restores', async () => {
  const source = parseExportPayload({
    ...archive,
    dashboard: { order: ['h1', 'removed'], groups: { h1: '晨间', removed: '删除的分组' }, compact: true },
  })
  assert.deepEqual(source.dashboard.order, ['h1'])
  assert.deepEqual(source.dashboard.groups, { h1: '晨间' })
  assert.throws(() => parseExportPayload({ ...archive, dashboard: false }), /首页偏好/)
  const plan = await planImport('user', source, parseExportPayload(archive))
  assert.equal(importSummary(plan, true), '已恢复本机首页设置')
  assert.equal(importSummary(plan, false), '已保留当前首页设置')
  const full = await planImport('user', source, empty)
  assert.match(importSummary(full, true), /习惯、.*组合、.*打卡记录、本机首页设置/)
  assert.match(importSummary(full, false), /打卡记录，已保留当前首页设置/)
})

test('plan backups remap habit IDs including archives and recover missing plans without replacing local edits', async () => {
  const original = { target: 4, days: [1, 3, 7], reminder: '17:15' }
  const source = parseExportPayload({ ...archive, plans: { h1: original, h2: original, missing: original } })
  assert.deepEqual(Object.keys(source.plans), ['h1', 'h2'])
  const first = await planImport('new', source, empty)
  const [a, b] = first.habits
  assert.deepEqual(first.plans, { [a.id]: original, [b.id]: original })
  const current = parseExportPayload({ ...first, plans: { [a.id]: { ...original, target: 2 } } })
  const retry = await planImport('new', source, current)
  assert.deepEqual(retry.plans, { [b.id]: original })
  assert.equal(importSummary(retry, false, 1), '已恢复 1 项打卡计划')
  assert.equal(importSummary(retry, false, 0), '已保留 1 项本机计划')
  assert.equal((await planImport('new', source, parseExportPayload(first))).plans, undefined)
  assert.throws(() => parseExportPayload({ ...archive, plans: { h1: { ...original, days: [] } } }), /打卡计划/)
  assert.throws(() => parseExportPayload({ ...archive, plans: [] }), /打卡计划/)
  assert.equal(parseExportPayload(archive).plans, undefined)
})
