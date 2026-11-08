import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { Session } from '@deepseek-ai/dsh-session'
import { SessionId } from '@deepseek-ai/dsh-session/types'
import type { NotifierConfig } from '../shared/protocol.ts'
import { ConfigStore } from '../host/config-store.ts'
import type { MailTransport, SentMail, SmtpMessage } from '../host/mailer.ts'
import { createEmailSendTool } from '../host/tool.ts'
import type { EmailTool, ToolSessionContext } from '../host/tool.ts'

/** 一份能通过保存校验的配置，形状与落盘文件一致。 */
const VALID: NotifierConfig = {
  smtp: { host: 'smtp.example.com', port: 587, secure: false, user: 'bot', pass: 'secret' },
  to: ['ops@example.com'],
  cc: ['audit@example.com'],
}

/** 测试体拿到的东西。 */
interface Harness {
  /** 临时根：工作目录在它下面的 `work`，配置目录在它下面的 `config`。 */
  readonly root: string
  /** 会话工作目录。 */
  readonly cwd: string
  /** 被测工具。 */
  readonly tool: EmailTool
  /** 假 transport 收到的消息。 */
  readonly sent: SmtpMessage[]
}

/**
 * 在临时目录里造一份工具与假 transport。
 * @param run - 测试体。
 * @param config - 先落盘的配置；不给就保持空配置。
 * @returns 测试体跑完后清理磁盘。
 */
async function withTool(run: (harness: Harness) => Promise<void>, config?: NotifierConfig): Promise<void> {
  const root = await mkdtemp(join(tmpdir(), 'notifier-tool-'))
  const cwd = join(root, 'work')
  await mkdir(cwd)
  const store = new ConfigStore(join(root, 'config'))
  const sent: SmtpMessage[] = []
  try {
    // 直接写文件而不是走 update：要覆盖"磁盘上有半份配置"这种保存校验挡不住的情形。
    if (config !== undefined) {
      await mkdir(join(root, 'config'), { recursive: true })
      await writeFile(join(root, 'config', 'config.json'), `${JSON.stringify(config)}\n`, 'utf8')
    }
    const transport: MailTransport = {
      async sendMail(message: SmtpMessage): Promise<SentMail> {
        sent.push(message)
        return { messageId: 'm-1', accepted: [...message.to], rejected: [] }
      },
    }
    const tool = createEmailSendTool({
      store,
      workingDirectory: { get: () => cwd },
      transportFactory: () => transport,
    })
    await run({ root, cwd, tool, sent })
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

/**
 * 一个指向固定会话的执行上下文。
 * @returns 只带 agent 会话的执行上下文。
 */
function execFor(): ToolSessionContext {
  return { agent: { session: Session.create(SessionId('notifier-tool')) } }
}

/**
 * 读一个值上的键，用来检查参数的 JSON Schema。
 * @param value - 待检查的值。
 * @returns 它的键。
 */
function keysOf(value: unknown): readonly string[] {
  if (typeof value !== 'object' || value === null) assert.fail('期望一个对象')
  return Object.keys(value)
}

test('没有配置时抛出可读错误，且一个字节都不发', async () => {
  await withTool(async ({ tool, sent }) => {
    await assert.rejects(
      tool.execute({ subject: 's', text: 't' }, execFor()),
      /notifier is not configured: missing smtp\.host, to/,
    )
    assert.deepEqual(sent, [])
  })
})

test('只缺收件人时说 missing to', async () => {
  const half: NotifierConfig = {
    smtp: { host: 'smtp.example.com', port: 587, secure: false, user: '', pass: '' },
    to: [],
    cc: [],
  }
  await withTool(async ({ tool, sent }) => {
    await assert.rejects(tool.execute({ subject: 's', text: 't' }, execFor()), /notifier is not configured: missing to/)
    assert.deepEqual(sent, [])
  }, half)
})

test('正常发信：收件人来自配置，结果是 messageId/accepted/rejected/attachments', async () => {
  await withTool(async ({ tool, sent }) => {
    const result = await tool.execute({ subject: 'AI 日报', text: '今天没有异常。' }, execFor())
    assert.deepEqual(result, {
      messageId: 'm-1',
      accepted: ['ops@example.com'],
      rejected: [],
      attachments: [],
    })
    assert.equal(sent.length, 1)
    assert.deepEqual(sent[0]?.to, ['ops@example.com'])
    assert.deepEqual(sent[0]?.cc, ['audit@example.com'])
    assert.equal(sent[0]?.subject, 'AI 日报')
    assert.equal(sent[0]?.attachments, undefined)
  }, VALID)
})

test('附件按工作目录解析，结果只回文件名与字节数', async () => {
  await withTool(async ({ tool, cwd, sent }) => {
    await mkdir(join(cwd, 'reports'))
    await writeFile(join(cwd, 'reports', 'daily.txt'), 'abc', 'utf8')

    const result = await tool.execute(
      { subject: 's', text: 't', attachments: ['reports/daily.txt'] },
      execFor(),
    )
    assert.deepEqual(result.attachments, [{ name: 'daily.txt', bytes: 3 }])
    const [attachment] = sent[0]?.attachments ?? []
    assert.equal(attachment?.filename, 'daily.txt')
    assert.equal(attachment?.content.toString('utf8'), 'abc')
  }, VALID)
})

test('附件越界时把附件错误原样透出，且不发信', async () => {
  await withTool(async ({ tool, root, sent }) => {
    await writeFile(join(root, 'secret.txt'), 'secret', 'utf8')
    await assert.rejects(
      tool.execute({ subject: 's', text: 't', attachments: ['../secret.txt'] }, execFor()),
      /attachment escapes the working directory: \.\.\/secret\.txt/,
    )
    assert.deepEqual(sent, [])
  }, VALID)
})

test('没有 agent 会话时抛错', async () => {
  await withTool(async ({ tool }) => {
    await assert.rejects(tool.execute({ subject: 's', text: 't' }, {}), /email_send: the tool ran without an agent session/)
  }, VALID)
})

test('参数只有 subject/text/attachments：模型无法指定收件人', async () => {
  await withTool(async ({ tool }) => {
    assert.deepEqual(keysOf(tool.parameters.properties), ['subject', 'text', 'attachments'])
  }, VALID)
})

test('render 给出收件人、拒收与附件的一句话', async () => {
  await withTool(async ({ tool }) => {
    const [block] = tool.output.render(
      { subject: 'AI 日报', text: 't' },
      {
        messageId: 'm-1',
        accepted: ['ops@example.com', 'dev@example.com'],
        rejected: ['bounce@example.com'],
        attachments: [{ name: 'report.pdf', bytes: 12_288 }],
      },
    )
    if (block === undefined || block.type !== 'text') assert.fail('结果应当是一段文本')
    assert.match(block.text, /^Sent "AI 日报" to 2 recipients \(1 rejected: bounce@example\.com\)\./)
    assert.match(block.text, /Attached: report\.pdf \(12 KB\)\./)
  }, VALID)
})

test('render：没有附件与拒收时不提这两件事', async () => {
  await withTool(async ({ tool }) => {
    const [block] = tool.output.render(
      { subject: 's', text: 't' },
      { messageId: 'm-1', accepted: ['ops@example.com'], rejected: [], attachments: [] },
    )
    if (block === undefined || block.type !== 'text') assert.fail('结果应当是一段文本')
    assert.equal(block.text, 'Sent "s" to 1 recipient.')
  }, VALID)
})
