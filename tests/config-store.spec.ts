import assert from 'node:assert/strict'
import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import type { NotifierConfig, SaveConfigBody } from '../shared/protocol.ts'
import { ConfigStore, EMPTY_CONFIG, toConfigView } from '../host/config-store.ts'

/** 一份能通过校验的提交。 */
const VALID: SaveConfigBody = {
  smtp: { host: 'smtp.example.com', port: 587, secure: false, user: 'bot', pass: 'secret' },
  to: ['ops@example.com'],
  cc: ['audit@example.com'],
}

/**
 * 造一个只有本次测试用的配置目录。
 * @param run - 收到存储与目录的测试体。
 * @returns 测试体跑完后清理磁盘。
 */
async function withStore(run: (store: ConfigStore, dir: string) => Promise<void>): Promise<void> {
  const dir = await mkdtemp(join(tmpdir(), 'notifier-config-'))
  try {
    await run(new ConfigStore(dir), dir)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

test('文件不存在时 read 返回空配置，且不创建文件', async () => {
  await withStore(async (store, dir) => {
    assert.deepEqual(await store.read(), EMPTY_CONFIG)
    assert.deepEqual(await readdir(dir), [])
  })
})

test('保存后能读回同一份配置，视图只暴露 hasPassword', async () => {
  await withStore(async (store) => {
    assert.deepEqual(await store.update(VALID), { ok: true, config: VALID })
    assert.deepEqual(await store.read(), VALID)
    assert.deepEqual(toConfigView(await store.read()), {
      smtp: { host: 'smtp.example.com', port: 587, secure: false, user: 'bot', hasPassword: true },
      to: ['ops@example.com'],
      cc: ['audit@example.com'],
    })
  })
})

test('再次提交省略 pass 时保留旧密码', async () => {
  await withStore(async (store) => {
    await store.update(VALID)
    const withoutPass: SaveConfigBody = {
      smtp: { host: 'smtp.example.com', port: 465, secure: true, user: 'bot' },
      to: ['ops@example.com'],
      cc: [],
    }
    const result = await store.update(withoutPass)
    assert.equal(result.ok, true)
    const config = await store.read()
    assert.equal(config.smtp.pass, 'secret')
    assert.equal(config.smtp.port, 465)
  })
})

test('再次提交空串 pass 时仍保留旧密码', async () => {
  await withStore(async (store) => {
    await store.update(VALID)
    const result = await store.update({ ...VALID, smtp: { ...VALID.smtp, pass: '' } })
    assert.equal(result.ok, true)
    assert.equal((await store.read()).smtp.pass, 'secret')
  })
})

test('端口不是 1..65535 的整数时被拒，且不落盘', async () => {
  await withStore(async (store, dir) => {
    const cases: readonly (readonly [number, string])[] = [
      [0, 'out-of-range'],
      [65536, 'out-of-range'],
      [1.5, 'not-integer'],
    ]
    for (const [port, reason] of cases) {
      const result = await store.update({ ...VALID, smtp: { ...VALID.smtp, port } })
      if (result.ok) assert.fail(`端口 ${port} 不应该通过`)
      assert.equal(result.problem.field, 'smtp.port')
      assert.equal(result.problem.reason, reason)
    }
    assert.deepEqual(await readdir(dir), [])
  })
})

test('to 为空时以 no-recipients 被拒', async () => {
  await withStore(async (store) => {
    const result = await store.update({ ...VALID, to: [] })
    if (result.ok) assert.fail('空 to 不应该通过')
    assert.equal(result.problem.field, 'to')
    assert.equal(result.problem.reason, 'no-recipients')
  })
})

test('非法邮箱按数组下标点名', async () => {
  await withStore(async (store) => {
    for (const address of ['nope', 'a@', 'a b@c.com']) {
      const result = await store.update({ ...VALID, to: [address] })
      if (result.ok) assert.fail(`to 里的 ${address} 不应该通过`)
      assert.equal(result.problem.field, 'to[0]')
      assert.equal(result.problem.reason, 'not-email')
    }

    const badCc = await store.update({ ...VALID, to: ['ops@example.com'], cc: ['ok@example.com', 'a@'] })
    if (badCc.ok) assert.fail('cc 里的 a@ 不应该通过')
    assert.equal(badCc.problem.field, 'cc[1]')
    assert.equal(badCc.problem.reason, 'not-email')
  })
})

test('空白 host 以 empty 被拒', async () => {
  await withStore(async (store) => {
    const result = await store.update({ ...VALID, smtp: { ...VALID.smtp, host: '   ' } })
    if (result.ok) assert.fail('空白 host 不应该通过')
    assert.equal(result.problem.field, 'smtp.host')
    assert.equal(result.problem.reason, 'empty')
  })
})

test('保存后目录里只有 config.json，没有临时文件残留', async () => {
  await withStore(async (store, dir) => {
    await store.update(VALID)
    assert.deepEqual((await readdir(dir)).toSorted(), ['config.json'])
  })
})

test('目标目录不存在时 update 自动创建', async () => {
  const parent = await mkdtemp(join(tmpdir(), 'notifier-config-nested-'))
  const dir = join(parent, 'a', 'b')
  try {
    const result = await new ConfigStore(dir).update(VALID)
    assert.equal(result.ok, true)
    const config: NotifierConfig = await new ConfigStore(dir).read()
    assert.deepEqual(config, VALID)
  } finally {
    await rm(parent, { recursive: true, force: true })
  }
})
