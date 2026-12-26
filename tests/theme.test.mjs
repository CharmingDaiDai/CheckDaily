import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { createThemeStore } from '../src/lib/theme.ts'

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
const init = html.match(/<script>([\s\S]*?)<\/script>/)[1]
const key = 'checkdaily-theme'

function browser(saved, dark = false, blocked = false) {
  const media = Object.assign(new EventTarget(), { matches: dark })
  const host = new EventTarget()
  const meta = { content: '#f7f8f5' }
  const root = { dataset: {} }
  host.document = { documentElement: root, querySelector: () => meta }
  host.matchMedia = () => media
  host.localStorage = {
    getItem(name) {
      if (blocked) throw new Error('Permission denied')
      return name === key ? saved : null
    },
    setItem(name, value) {
      if (blocked) throw new Error('Permission denied')
      assert.equal(name, key)
      saved = value
    },
  }
  const boot = () => runInNewContext(init, { window: host, document: host.document, localStorage: host.localStorage })
  function setSystem(matches) {
    media.matches = matches
    media.dispatchEvent(new Event('change'))
  }
  function sync(value, name = key) {
    saved = value
    host.dispatchEvent(Object.assign(new Event('storage'), { key: name }))
  }
  return { host, root, meta, boot, setSystem, sync }
}

test('first paint matches the chosen or system theme before React loads', () => {
  for (const saved of [null, 'light', 'dark', 'system', 'unexpected']) {
    for (const dark of [true, false]) {
      const { host, root, meta, boot } = browser(saved, dark)
      boot()
      const expected = ['light', 'dark'].includes(saved) ? saved : dark ? 'dark' : 'light'
      assert.equal(root.dataset.theme ?? 'light', expected)
      const color = meta.content
      assert.equal(color, expected === 'light' ? '#f7f8f5' : '#161917')
      const store = createThemeStore(host)
      const unsubscribe = store.subscribe(() => {})
      assert.equal(store.getSnapshot().resolved, expected)
      assert.equal(root.dataset.theme, expected)
      assert.equal(meta.content, color)
      unsubscribe()
    }
  }
})

test('system changes update both the page and browser UI until manually overridden', () => {
  const { host, root, meta, setSystem } = browser()
  const store = createThemeStore(host)
  let calls = 0
  const stop = store.subscribe(() => calls++)
  setSystem(true)
  assert.equal(root.dataset.theme, 'dark')
  assert.equal(meta.content, '#161917')
  store.setTheme('light')
  assert.equal(host.localStorage.getItem(key), 'light')
  const manual = store.getSnapshot()
  setSystem(false)
  setSystem(true)
  assert.equal(store.getSnapshot(), manual)
  assert.equal(meta.content, '#f7f8f5')
  assert.equal(calls, 2)
  store.setTheme('system')
  assert.equal(root.dataset.theme, 'dark')
  assert.equal(calls, 3)
  stop()
  setSystem(false)
  assert.equal(calls, 3)
})

test('other tabs, storage clearing and restored pages refresh all subscribers', () => {
  const { host, root, sync } = browser('light', true)
  const store = createThemeStore(host)
  let first = 0
  let second = 0
  const stop = store.subscribe(() => first++)
  const stopOther = store.subscribe(() => second++)
  sync('dark', 'ignored-key')
  assert.equal(root.dataset.theme, 'light')
  sync('dark')
  assert.equal(root.dataset.theme, 'dark')
  stop()
  sync(null, null)
  assert.equal(store.getSnapshot().theme, 'system')
  host.localStorage.setItem(key, 'light')
  host.dispatchEvent(new Event('pageshow'))
  assert.equal(root.dataset.theme, 'light')
  assert.deepEqual([first, second], [1, 3])
  stopOther()
})

test('blocked local storage still permits an in-memory override', () => {
  const { host, root, boot, setSystem } = browser(null, true, true)
  boot()
  assert.equal(root.dataset.theme, 'dark')
  const store = createThemeStore(host)
  const stop = store.subscribe(() => {})
  store.setTheme('light')
  host.dispatchEvent(new Event('pageshow'))
  setSystem(true)
  assert.deepEqual(store.getSnapshot(), { theme: 'light', resolved: 'light', temporary: true })
  assert.equal(root.dataset.theme, 'light')
  stop()
})
