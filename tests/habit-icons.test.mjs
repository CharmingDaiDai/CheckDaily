import assert from 'node:assert/strict'
import test from 'node:test'
import { habitGlyphs } from '../src/lib/habitGlyphs.ts'
import { getIcon, iconCategories, pickerKeys, suggestIcon, swatches } from '../src/lib/habitIconCatalog.ts'

test('every glyph can be found by category and label, with an available default color', () => {
  const visible = new Set(iconCategories.flatMap(category => pickerKeys(category, '', false, 'target')))
  const keys = Object.keys(habitGlyphs)
  assert.deepEqual(visible, new Set(keys.filter(key => key !== 'combo')))
  for (const key of keys) {
    const { label, color } = getIcon(key)
    assert.ok(pickerKeys('常用', label, true, 'combo').includes(key), label)
    assert.ok(swatches.some(swatch => swatch.value === color), label)
  }
})

test('previously saved preset keys are still supported', () => {
  const saved = [
    'pushup', 'situp', 'plank', 'jump-rope', 'squat', 'high-knees', 'run', 'cycling', 'swim',
    'cardio', 'mobility', 'training', 'read', 'water', 'walk', 'journal', 'sleep', 'sun',
    'music', 'language', 'mindful', 'focus', 'break', 'food', 'combo',
  ]
  for (const key of saved) assert.equal(getIcon(key)?.key, key)
  assert.equal(getIcon('unknown'), undefined)
})

test('suggestions favor specific names and avoid partial English matches', () => {
  const examples = {
    '晨跑 5 公里': 'run', '睡前阅读 20 分钟': 'read', '喝够 8 杯水': 'water', 背单词: 'language',
    早点睡觉: 'sleep', 早起: 'sun', 记录开销: 'finance', '散步一万步': 'walk', 瑜伽训练: 'yoga',
    晨间运动: 'training', 'Jump Rope 10 min': 'jump-rope', '50 push-ups': 'pushup', brunch: 'target',
  }
  for (const [name, key] of Object.entries(examples)) assert.equal(suggestIcon(name, false), key, name)
  assert.equal(suggestIcon('', false), 'target')
  assert.equal(suggestIcon('自定义', true), 'combo')
})

test('search crosses categories and accepts aliases, pinyin and full names', () => {
  const search = query => pickerKeys('生活', query, false, 'target')
  for (const [query, key] of [['喝水', 'water'], ['yuJia', 'yoga'], ['早睡', 'sleep'], ['每天读书 30 分钟', 'read']]) {
    assert.ok(search(query).includes(key), query)
  }
  assert.deepEqual(search('未定义项'), [])
  assert.deepEqual(search('组合'), [])
})

test('a new selection and the previous icon remain available in the common group', () => {
  for (const original of ['🏃‍♀️', 'focus', 'code', 'music']) {
    for (const current of ['music', 'focus', 'study', '🏃‍♀️']) {
      const keys = pickerKeys('常用', '', false, current, original)
      assert.ok(keys.includes(original))
      assert.ok(keys.includes(current))
      assert.equal(keys.length, new Set(keys).size)
    }
  }
})
