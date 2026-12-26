import test from 'node:test'
import assert from 'node:assert/strict'
import { subscribePreferences, preferenceValue, readDashboard, restoreDashboard, savedDashboard, savePreference } from '../src/lib/preferences.ts'

test('legacy compact mode migrates without sharing new settings between accounts', () => {
  const store = new Map([['dashboard-compact', 'true']])
  globalThis.localStorage = { getItem: key => store.get(key) ?? null, setItem: (k, v) => store.set(k, v) }
  globalThis.window = new EventTarget()
  let changes = 0
  const stop = subscribePreferences(() => changes++)
  const read = id => readDashboard(preferenceValue(id, 'dashboard'))
  assert.equal(read('a').compact, true)
  assert.equal(savePreference('a', 'dashboard', { compact: false, groups: { x: '日常' } }), true)
  assert.equal(read('a').compact, false)
  assert.deepEqual(read('b').groups, {})
  assert.equal(savePreference('', 'dashboard', {}), false)
  window.dispatchEvent(new Event('storage'))
  stop()
  window.dispatchEvent(new Event('storage'))
  assert.equal(changes, 2)
  assert.equal(readDashboard('{').compact, true)
  delete globalThis.localStorage
  delete globalThis.window
  assert.equal(savePreference('a', 'dashboard', {}), false)
  assert.equal(read('a').compact, false)
})

test('restore skips concurrent edits, recovers malformed storage and allows retry after a write failure', () => {
  const store = new Map()
  globalThis.window = new EventTarget()
  globalThis.localStorage = { getItem: key => store.get(key), setItem: () => { throw new Error('quota') } }
  try {
    const dashboard = readDashboard('{"compact":true}')
    for (const invalid of ['{', 'false', 'null', '"x"', '[]']) assert.equal(savedDashboard(invalid), undefined)
    assert.throws(() => restoreDashboard('a', dashboard), /存储/)
    localStorage.getItem = () => { throw new Error('blocked') }
    assert.throws(() => restoreDashboard('a', dashboard), /无法核对/)
    localStorage.getItem = key => store.get(key)
    localStorage.setItem = (key, value) => store.set(key, value)
    savePreference('a', 'dashboard', 'invalid')
    assert.equal(restoreDashboard('a', dashboard), true)
    assert.equal(restoreDashboard('a', { ...dashboard, compact: false }), false)
    assert.equal(savedDashboard(preferenceValue('a', 'dashboard')).compact, true)
    assert.equal(restoreDashboard('b', { ...dashboard, compact: false }), true)
    assert.equal(savedDashboard(preferenceValue('b', 'dashboard')).compact, false)
  } finally {
    delete globalThis.localStorage
    delete globalThis.window
  }
})
