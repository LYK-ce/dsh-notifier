/**
 * `email_send` 工具。
 *
 * 参数只有主题、正文与附件：收件人来自设置页保存的配置，模型结构上无法指定。
 * 附件路径按会话工作目录解析，越界、缺失、超限都在发信之前拒绝。
 */
import type { Session } from '@deepseek-ai/dsh-session'
import { defineTool } from '@deepseek-ai/dsh-tools'
import type { ToolDefinition } from '@deepseek-ai/dsh-tools'
import type { ConfigStore } from './config-store.ts'
import { configurationError } from './config-store.ts'
import { resolveAttachments } from './attachments.ts'
import { createMailer, failureMessage } from './mailer.ts'
import type { SentMail, TransportFactory } from './mailer.ts'

/** 工具名，也用作错误文案前缀。 */
const TOOL_NAME = 'email_send'

/** 结果里每个附件的一行。 */
export interface AttachmentInfo {
  /** 文件名。 */
  readonly name: string
  /** 字节数。 */
  readonly bytes: number
}

/** `email_send` 的返回值。 */
export interface EmailSendResult {
  /** 服务器分配的 message id；服务器没给时为空串。 */
  readonly messageId: string
  /** 被接收的收件人。 */
  readonly accepted: readonly string[]
  /** 被拒收的收件人。 */
  readonly rejected: readonly string[]
  /** 本次真正附上的文件。 */
  readonly attachments: readonly AttachmentInfo[]
}

/**
 * 执行上下文里本工具用到的部分：当前 agent 的会话。
 *
 * 比 `ToolRunContext` 窄（参数逆变），所以测试可以直接传一个只有会话的上下文，
 * 不必伪造整份执行身份。
 */
export interface ToolSessionContext {
  /** 调用方 agent；没有它就拿不到会话，也就拿不到工作目录。 */
  readonly agent?: { readonly session: Session }
}

/** `defineTool` 的定义，但 execute 的第二个参数收窄成 {@link ToolSessionContext}。 */
export interface EmailTool extends Omit<ToolDefinition, 'execute'> {
  /**
   * 执行一次发信。
   * @param args - 已按 schema 校验的参数。
   * @param exec - 执行上下文。
   * @returns 发信结果。
   */
  execute(args: unknown, exec: ToolSessionContext): Promise<EmailSendResult>
}

/** 工具依赖。 */
export interface EmailToolOptions {
  /** 配置存储；收件人与 SMTP 参数都从它读。 */
  readonly store: ConfigStore
  /** 会话工作目录服务；只在有附件时用到。 */
  readonly workingDirectory: { get(session: Session): string }
  /** 发信实现；测试注入假 transport，生产省略。 */
  readonly transportFactory?: TransportFactory
}

/** 输出声明：模型只需要知道发到了谁、附件有多大。 */
const RESULT = {
  type: 'object',
  additionalProperties: false,
  properties: {
    messageId: { type: 'string', required: true, description: 'Message id assigned by the SMTP server; empty when the server reported none.' },
    accepted: {
      type: 'array',
      items: { type: 'string' },
      required: true,
      description: 'Recipients the server accepted, taken from the plugin configuration.',
    },
    rejected: {
      type: 'array',
      items: { type: 'string' },
      required: true,
      description: 'Recipients the server rejected, taken from the plugin configuration.',
    },
    attachments: {
      type: 'array',
      required: true,
      description: 'Files actually attached, in the order they were given.',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          name: { type: 'string', required: true, description: 'File name as it appears in the email.' },
          bytes: { type: 'integer', required: true, description: 'Size of the attached file in bytes.' },
        },
      },
    },
  },
} as const

/**
 * 造 `email_send` 工具。
 * @param options - 配置存储、工作目录服务与可选的 transport 工厂。
 * @returns 可注册进 `ctx.tools` 的定义。
 */
export function createEmailSendTool(options: EmailToolOptions): EmailTool {
  return defineTool({
    name: TOOL_NAME,
    description: 'Send an email to the recipients configured in the dsh-notifier settings. The tool cannot choose '
      + 'recipients: to and cc come from the plugin configuration. Attachments are file paths relative to the session '
      + 'working directory (or absolute paths inside it); at most 20 MB in total.',
    parameters: {
      subject: {
        type: 'string',
        required: true,
        description: 'Subject line of the email.',
      },
      text: {
        type: 'string',
        required: true,
        description: 'Plain-text body of the email.',
      },
      attachments: {
        type: 'array',
        items: { type: 'string' },
        description: 'Files to attach: paths relative to the session working directory, or absolute paths inside it. '
          + 'At most 20 MB in total.',
      },
    },
    output: {
      schema: RESULT,
      render: (args, value) => [{ type: 'text', text: sentText(args.subject, value) }],
    },
    async execute(args, exec) {
      const session = exec.agent?.session
      if (session === undefined) throw new Error(`${TOOL_NAME}: the tool ran without an agent session`)

      const config = await options.store.read()
      // 配置不全先失败：省掉附件 I/O，也让模型看到唯一需要人做的事。
      const problem = configurationError(config)
      if (problem !== null) throw new Error(`notifier is not configured: ${problem}`)

      const paths = args.attachments ?? []
      const attachments = paths.length === 0
        ? []
        : await resolveAttachments(paths, options.workingDirectory.get(session))

      let sent: SentMail
      try {
        sent = await createMailer(config, options.transportFactory).send({
          subject: args.subject,
          text: args.text,
          ...(attachments.length === 0
            ? {}
            : { attachments: attachments.map((file) => ({ filename: file.name, content: file.content })) }),
        })
      } catch (error) {
        throw new Error(`${TOOL_NAME}: failed to send the email: ${failureMessage(error)}`, { cause: error })
      }

      return {
        messageId: sent.messageId,
        accepted: [...sent.accepted],
        rejected: [...sent.rejected],
        attachments: attachments.map((file) => ({ name: file.name, bytes: file.bytes })),
      }
    },
  }) as EmailTool // 只把 execute 的上下文参数收窄，运行时是同一个函数
}

/**
 * 给模型的一句话结论。
 * @param subject - 本次主题。
 * @param value - 发信结果。
 * @returns 收件人数、拒收情况与附件清单。
 */
function sentText(subject: string, value: EmailSendResult): string {
  const count = value.accepted.length
  const head = `Sent "${subject}" to ${count} recipient${count === 1 ? '' : 's'}`
  const rejected = value.rejected.length === 0
    ? ''
    : ` (${value.rejected.length} rejected: ${value.rejected.join(', ')})`
  const attached = value.attachments.length === 0
    ? ''
    : ` Attached: ${value.attachments.map((file) => `${file.name} (${describeBytes(file.bytes)})`).join(', ')}.`
  return `${head}${rejected}.${attached}`
}

/**
 * 把字节数写成人看的大小。
 * @param bytes - 字节数。
 * @returns 例如 `512 B`、`12 KB`、`1.5 MB`。
 */
function describeBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  const kilobytes = bytes / 1024
  return kilobytes < 1024 ? `${Math.round(kilobytes)} KB` : `${(kilobytes / 1024).toFixed(1)} MB`
}
