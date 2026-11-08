import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import type { ConfigView, ErrorBody, SaveConfigBody, TestMailResponse } from '../shared/protocol.ts'
import { ConfigStore } from '../host/config-store.ts'
import type { MailTransport, SentMail, SmtpMessage } from '../host/mailer.ts'
import { handleConfig, handleTestMail } from '../host/routes.ts'

/** 一份能通过校验的提交。 */
const VALID: SaveConfigBody = {
  smtp: { host: 'smtp.example.com', port: 587, secure: false, user: 'bot', pass: 'secret' },
  to: ['ops@example.com'],
  cc: ['audit@example.com'],
}

/**
 * 造一个只有本次测试用的配置目录。
 * @param run - 收到配置存储的测试体。
 * @returns 测试体跑完后清理磁盘。
 */
async function withStore(run: (store: ConfigStore) => Promise<void>): Promise<void> {
  const dir = await mkdtemp(join(tmpdir(), 'notifier-routes-'))
  try {
    await run(new ConfigStore(dir))
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

/**
 * 造一个指向配置路由的请求。
 * @param method - HTTP 方法。
 * @param body - 请求体；字符串原样发送，其余 JSON 序列化，未传时不带体。
 * @returns 该请求。
 */
function configRequest(method: string, body?: unknown): Request {
  return new Request('http://127.0.0.1/api/notifier.config', {
    method,
    ...(body === undefined ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) }),
  })
}

/**
 * 读响应体。
 * @param response - 路由返回的响应。
 * @returns 解析后的 JSON。
 */
async function jsonOf<T>(response: Response): Promise<T> {
  return await response.json() as T
}

test('GET 空配置：200、hasPassword 为 false、响应里没有 pass 字段', async () => {
  await withStore(async (store) => {
    const response = await handleConfig(store, configRequest('GET'))
    assert.equal(response.status, 200)
    const view = await jsonOf<ConfigView>(response)
    assert.deepEqual(view.smtp, { host: '', port: 587, secure: false, user: '', hasPassword: false })
    assert.equal(Object.hasOwn(view.smtp, 'pass'), false)
    assert.deepEqual(view.to, [])
    assert.deepEqual(view.cc, [])
  })
})

test('POST 合法配置：返回视图，明文密码不出现在任何响应里', async () => {
  await withStore(async (store) => {
    const saved = await handleConfig(store, configRequest('POST', VALID))
    assert.equal(saved.status, 200)
    const view = await jsonOf<ConfigView>(saved)
    assert.equal(view.smtp.host, 'smtp.example.com')
    assert.equal(view.smtp.hasPassword, true)
    assert.equal(JSON.stringify(view).includes('secret'), false)

    const readBack = await handleConfig(store, configRequest('GET'))
    assert.equal(readBack.status, 200)
    const fetched = await jsonOf<ConfigView>(readBack)
    assert.deepEqual(fetched, view)
    assert.equal(JSON.stringify(fetched).includes('secret'), false)
  })
})

test('POST 省略或留空 pass 时保留旧密码', async () => {
  await withStore(async (store) => {
    await handleConfig(store, configRequest('POST', VALID))

    const withoutPass: SaveConfigBody = {
      smtp: { host: 'smtp.example.com', port: 2525, secure: false, user: 'bot' },
      to: ['ops@example.com'],
      cc: [],
    }
    const second = await handleConfig(store, configRequest('POST', withoutPass))
    assert.equal(second.status, 200)
    assert.equal((await store.read()).smtp.pass, 'secret')

    const view = await jsonOf<ConfigView>(await handleConfig(store, configRequest('GET')))
    assert.equal(view.smtp.hasPassword, true)
    assert.equal(view.smtp.port, 2525)

    const emptied = await handleConfig(store, configRequest('POST', { ...VALID, smtp: { ...VALID.smtp, pass: '' } }))
    assert.equal(emptied.status, 200)
    assert.equal((await store.read()).smtp.pass, 'secret')
  })
})

test('POST 缺省 cc 按空数组保存', async () => {
  await withStore(async (store) => {
    const response = await handleConfig(store, configRequest('POST', {
      smtp: { host: 'smtp.example.com', port: 587, secure: false, user: 'bot', pass: 'secret' },
      to: ['ops@example.com'],
    }))
    assert.equal(response.status, 200)
    assert.deepEqual((await jsonOf<ConfigView>(response)).cc, [])
    assert.deepEqual((await store.read()).cc, [])
  })
})

test('非法端口、空 to、非法邮箱：400 且磁盘配置不变', async () => {
  await withStore(async (store) => {
    await handleConfig(store, configRequest('POST', VALID))
    const before = await store.read()

    const cases: readonly (readonly [SaveConfigBody, string])[] = [
      [{ ...VALID, smtp: { ...VALID.smtp, port: 0 } }, 'smtp.port'],
      [{ ...VALID, to: [] }, 'to'],
      [{ ...VALID, to: ['nope'] }, 'to[0]'],
      [{ ...VALID, cc: ['a@'] }, 'cc[0]'],
    ]
    for (const [body, field] of cases) {
      const response = await handleConfig(store, configRequest('POST', body))
      assert.equal(response.status, 400, field)
      const error = await jsonOf<ErrorBody>(response)
      assert.equal(error.field, field)
      assert.equal(typeof error.reason, 'string')
      assert.equal(typeof error.error, 'string')
    }
    assert.deepEqual(await store.read(), before)
  })
})

test('请求体不是 JSON 或结构不对：400 且不落盘', async () => {
  await withStore(async (store) => {
    const notJson = await handleConfig(store, configRequest('POST', 'not json'))
    assert.equal(notJson.status, 400)
    assert.equal((await jsonOf<ErrorBody>(notJson)).error, 'invalid notifier request body')

    const malformed: readonly unknown[] = [
      {},
      { smtp: {} },
      { smtp: { host: 'smtp.example.com' } },
      { smtp: { ...VALID.smtp }, to: 'ops@example.com' },
      { smtp: { ...VALID.smtp }, to: [1] },
      { smtp: { ...VALID.smtp, secure: 'no' }, to: ['ops@example.com'] },
      { smtp: { ...VALID.smtp, pass: 1 }, to: ['ops@example.com'] },
    ]
    for (const body of malformed) {
      const response = await handleConfig(store, configRequest('POST', body))
      assert.equal(response.status, 400)
      assert.equal((await jsonOf<ErrorBody>(response)).error, 'invalid notifier config')
    }
    assert.deepEqual(await store.read(), { smtp: { host: '', port: 587, secure: false, user: '', pass: '' }, to: [], cc: [] })
  })
})

test('不支持的方法返回 405', async () => {
  await withStore(async (store) => {
    const response = await handleConfig(store, configRequest('PUT'))
    assert.equal(response.status, 405)
    assert.equal((await jsonOf<ErrorBody>(response)).error, 'method not allowed')
  })
})

/**
 * 造一个指向测试发信路由的请求。
 * @param method - HTTP 方法。
 * @returns 该请求。
 */
function testRequest(method: string): Request {
  return new Request('http://127.0.0.1/api/notifier.test', { method })
}

/**
 * 造一个记录收到消息的假 transport。
 * @param sent - 记录用的数组。
 * @returns 假 transport。
 */
function fakeTransport(sent: SmtpMessage[]): MailTransport {
  return {
    async sendMail(message: SmtpMessage): Promise<SentMail> {
      sent.push(message)
      return { messageId: 'm-test', accepted: [...message.to], rejected: [] }
    },
  }
}

test('POST 测试邮件：未配置时 400 并列出缺项，不发信', async () => {
  await withStore(async (store) => {
    const sent: SmtpMessage[] = []
    const response = await handleTestMail(store, testRequest('POST'), () => fakeTransport(sent))
    assert.equal(response.status, 400)
    assert.equal(
      (await jsonOf<ErrorBody>(response)).error,
      'notifier is not configured: missing smtp.host, to',
    )
    assert.deepEqual(sent, [])
  })
})

test('POST 测试邮件：主题固定、正文带时间戳，收件人来自配置', async () => {
  await withStore(async (store) => {
    await handleConfig(store, configRequest('POST', VALID))
    const sent: SmtpMessage[] = []
    const response = await handleTestMail(store, testRequest('POST'), () => fakeTransport(sent))
    assert.equal(response.status, 200)
    assert.deepEqual(await jsonOf<TestMailResponse>(response), {
      messageId: 'm-test',
      accepted: ['ops@example.com'],
      rejected: [],
    })

    assert.equal(sent.length, 1)
    const message = sent[0]
    assert.ok(message !== undefined)
    assert.equal(message.subject, 'dsh-notifier test')
    assert.match(message.text, /at \d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z/)
    assert.deepEqual(message.to, ['ops@example.com'])
    assert.deepEqual(message.cc, ['audit@example.com'])
  })
})

test('POST 测试邮件：发信失败返回 500 并带上原因', async () => {
  await withStore(async (store) => {
    await handleConfig(store, configRequest('POST', VALID))
    const transport: MailTransport = {
      async sendMail(): Promise<SentMail> {
        throw new Error('connect ECONNREFUSED 127.0.0.1:587')
      },
    }
    const response = await handleTestMail(store, testRequest('POST'), () => transport)
    assert.equal(response.status, 500)
    assert.equal(
      (await jsonOf<ErrorBody>(response)).error,
      'failed to send the test email: connect ECONNREFUSED 127.0.0.1:587',
    )
  })
})

test('测试发信路由只接受 POST', async () => {
  await withStore(async (store) => {
    const response = await handleTestMail(store, testRequest('GET'))
    assert.equal(response.status, 405)
    assert.equal((await jsonOf<ErrorBody>(response)).error, 'method not allowed')
  })
})
