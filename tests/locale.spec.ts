import assert from 'node:assert/strict'
import { test } from 'node:test'
import { NS, en, zh } from '../client/locale.ts'

/** 文案里的 `{name}` 占位符，排好序便于比较。 */
function placeholdersOf(text: string): readonly string[] {
  return [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? '').toSorted()
}

test('字典：命名空间固定为 notifier', () => {
  assert.equal(NS, 'notifier')
})

test('字典：zh 与 en 的键集完全一致', () => {
  assert.deepEqual(Object.keys(en).toSorted(), Object.keys(zh).toSorted())
})

test('字典：每条文案非空，且两种语言的占位符一致', () => {
  const translated = new Map(Object.entries(en))
  for (const [key, text] of Object.entries(zh)) {
    assert.notEqual(text.trim(), '', `zh.${key} is empty`)
    const english = translated.get(key)
    assert.notEqual(english, undefined, `en.${key} is missing`)
    assert.notEqual(english?.trim(), '', `en.${key} is empty`)
    assert.deepEqual(placeholdersOf(text), placeholdersOf(english ?? ''), `placeholders differ for ${key}`)
  }
})

test('字典：设置页需要的文案都有', () => {
  const required = [
    'panel',
    'smtp.host', 'smtp.port', 'smtp.secure', 'smtp.user', 'smtp.pass',
    'recipients.to', 'recipients.cc',
    'action.save', 'action.test',
    'status.loading', 'status.saved', 'status.saveFailed',
  ]
  const keys = new Set(Object.keys(zh))
  for (const key of required) assert.ok(keys.has(key), `missing locale key ${key}`)
})
