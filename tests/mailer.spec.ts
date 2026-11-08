import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { NotifierConfig } from '../shared/protocol.ts'
import { createMailer, smtpOptions } from '../host/mailer.ts'
import type { MailTransport, SentMail, SmtpMessage } from '../host/mailer.ts'

/** 一份能发信的配置。 */
const CONFIG: NotifierConfig = {
  smtp: { host: 'smtp.example.com', port: 587, secure: false, user: 'bot', pass: 'secret' },
  to: ['ops@example.com', 'dev@example.com'],
  cc: ['audit@example.com'],
}

/** 记录收到消息的假 transport，让单测完全不碰网络。 */
interface FakeTransport extends MailTransport {
  /** 收到过的消息，按发送顺序。 */
  readonly sent: SmtpMessage[]
}

/**
 * 造一个假 transport。
 * @param info - 回执；默认收件人全被接收。
 * @returns 假 transport 与它收到的消息列表。
 */
function fakeTransport(info: SentMail = {
  messageId: 'm-1',
  accepted: ['ops@example.com', 'dev@example.com'],
  rejected: [],
}): FakeTransport {
  const sent: SmtpMessage[] = []
  return {
    sent,
    async sendMail(message: SmtpMessage): Promise<SentMail> {
      sent.push(message)
      return info
    },
  }
}

test('收件人来自配置而不是调用方，主题与正文原样带上', async () => {
  const transport = fakeTransport()
  const mailer = createMailer(CONFIG, () => transport)
  await mailer.send({ subject: 'AI 日报', text: '今天没有异常。' })

  assert.equal(transport.sent.length, 1)
  const message = transport.sent[0]
  assert.ok(message !== undefined)
  assert.deepEqual(message.to, CONFIG.to)
  assert.deepEqual(message.cc, CONFIG.cc)
  assert.equal(message.subject, 'AI 日报')
  assert.equal(message.text, '今天没有异常。')
  assert.equal(message.attachments, undefined)
})

test('发信结果原样透传', async () => {
  const info: SentMail = { messageId: 'm-42', accepted: ['ops@example.com'], rejected: ['dev@example.com'] }
  const mailer = createMailer(CONFIG, () => fakeTransport(info))
  assert.deepEqual(await mailer.send({ subject: 's', text: 't' }), info)
})

test('附件按 filename/content 透传给 transport', async () => {
  const transport = fakeTransport()
  const mailer = createMailer(CONFIG, () => transport)
  await mailer.send({
    subject: 's',
    text: 't',
    attachments: [{ filename: 'report.pdf', content: Buffer.from('%PDF') }],
  })
  const message = transport.sent[0]
  assert.ok(message !== undefined)
  const [attachment] = message.attachments ?? []
  assert.equal(attachment?.filename, 'report.pdf')
  assert.equal(attachment?.content.toString('utf8'), '%PDF')
})

test('发件人取 smtp.user；user 为空时不带 from', async () => {
  const withUser = fakeTransport()
  await createMailer(CONFIG, () => withUser).send({ subject: 's', text: 't' })
  assert.equal(withUser.sent[0]?.from, 'bot')

  const anonymous: NotifierConfig = { ...CONFIG, smtp: { ...CONFIG.smtp, user: '', pass: '' } }
  const withoutUser = fakeTransport()
  await createMailer(anonymous, () => withoutUser).send({ subject: 's', text: 't' })
  const message = withoutUser.sent[0]
  assert.ok(message !== undefined)
  assert.equal(Object.hasOwn(message, 'from'), false)
})

test('smtpOptions：主机、端口、TLS 与三个 10 秒超时', () => {
  assert.deepEqual(smtpOptions(CONFIG), {
    host: 'smtp.example.com',
    port: 587,
    secure: false,
    auth: { user: 'bot', pass: 'secret' },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 10_000,
  })
})

test('smtpOptions：user 为空时没有 auth，隐式 TLS 跟随配置', () => {
  const anonymous: NotifierConfig = {
    smtp: { host: 'relay.example.com', port: 465, secure: true, user: '', pass: '' },
    to: ['ops@example.com'],
    cc: [],
  }
  const options = smtpOptions(anonymous)
  assert.equal(options.secure, true)
  assert.equal(options.port, 465)
  assert.equal(Object.hasOwn(options, 'auth'), false)
})
