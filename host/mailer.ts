/**
 * nodemailer 封装。
 *
 * 收件人只来自 {@link NotifierConfig}：{@link MailInput} 里没有收件人字段，模型与调用方结构上无法指定。
 * transport 可注入（{@link TransportFactory}），单测用假实现跑，完全不碰网络与 DNS。
 */
import { createTransport } from 'nodemailer'
import type { SmtpTransportOptions } from 'nodemailer'
import type { NotifierConfig } from '../shared/protocol.ts'

/** 建连、SMTP 问候与 socket 空闲的超时（毫秒）：设置页点"测试"不能无限转圈。 */
const SMTP_TIMEOUT_MS = 10_000

/** 一个附件的文件名与内容。 */
export interface MailAttachment {
  /** 展示在邮件里的文件名。 */
  readonly filename: string
  /** 文件内容。 */
  readonly content: Buffer
}

/** 一次发信的输入：没有收件人字段，收件人只能来自配置。 */
export interface MailInput {
  /** 主题。 */
  readonly subject: string
  /** 纯文本正文。 */
  readonly text: string
  /** 附件；省略表示不带附件。 */
  readonly attachments?: readonly MailAttachment[]
}

/** 发信结果。 */
export interface SentMail {
  /** 服务器分配的 message id；服务器没给时为空串。 */
  readonly messageId: string
  /** 被接收的收件人。 */
  readonly accepted: readonly string[]
  /** 被拒收的收件人。 */
  readonly rejected: readonly string[]
}

/** 一次 SMTP 发送的完整消息，收件人已经由配置填好。 */
export interface SmtpMessage {
  /** 发件人；`smtp.user` 为空时省略。 */
  readonly from?: string
  /** 收件人，来自 `config.to`。 */
  readonly to: readonly string[]
  /** 抄送，来自 `config.cc`。 */
  readonly cc: readonly string[]
  /** 主题。 */
  readonly subject: string
  /** 纯文本正文。 */
  readonly text: string
  /** 附件。 */
  readonly attachments?: readonly MailAttachment[]
}

/** 发信实现；假实现让单测不必联网。 */
export interface MailTransport {
  /**
   * 发一封已组装好的消息。
   * @param message - 含收件人的完整消息。
   * @returns 发信结果。
   */
  sendMail(message: SmtpMessage): Promise<SentMail>
}

/**
 * 按配置建一个 transport。
 * @param config - 落盘的配置。
 * @returns 该配置对应的 transport。
 */
export type TransportFactory = (config: NotifierConfig) => MailTransport

/** 发信入口。 */
export interface Mailer {
  /**
   * 发一封信；收件人由创建时的配置决定。
   * @param input - 主题、正文与附件。
   * @returns 发信结果。
   */
  send(input: MailInput): Promise<SentMail>
}

/**
 * 把配置翻译成 nodemailer 的 SMTP 参数。
 *
 * 单独导出是为了让单测直接断言连接参数，不必真的建 transport。
 * @param config - 落盘的配置。
 * @returns 主机、端口、TLS、可选的登录参数与三个 10 秒超时。
 */
export function smtpOptions(config: NotifierConfig): SmtpTransportOptions {
  const { host, port, secure, user, pass } = config.smtp
  return {
    host,
    port,
    secure,
    ...(user === '' ? {} : { auth: { user, pass } }),
    connectionTimeout: SMTP_TIMEOUT_MS,
    greetingTimeout: SMTP_TIMEOUT_MS,
    socketTimeout: SMTP_TIMEOUT_MS,
  }
}

/**
 * 默认 transport：真的走 nodemailer。建 transport 不连接，第一次发信才连。
 * @param config - 落盘的配置。
 * @returns 包着 nodemailer 的 transport。
 */
function nodemailerTransport(config: NotifierConfig): MailTransport {
  const transporter = createTransport(smtpOptions(config))
  return {
    async sendMail(message: SmtpMessage): Promise<SentMail> {
      const info = await transporter.sendMail(message)
      return {
        messageId: info.messageId ?? '',
        accepted: info.accepted ?? [],
        rejected: info.rejected ?? [],
      }
    },
  }
}

/**
 * 造一个 mailer。
 * @param config - 落盘的配置；收件人与 SMTP 参数都取自它。
 * @param transportFactory - transport 工厂；省略时用 nodemailer，测试传假实现。
 * @returns 该配置对应的发信入口。
 */
export function createMailer(config: NotifierConfig, transportFactory: TransportFactory = nodemailerTransport): Mailer {
  const transport = transportFactory(config)
  return {
    async send(input: MailInput): Promise<SentMail> {
      return await transport.sendMail({
        ...(config.smtp.user === '' ? {} : { from: config.smtp.user }),
        to: config.to,
        cc: config.cc,
        subject: input.subject,
        text: input.text,
        ...(input.attachments === undefined ? {} : { attachments: input.attachments }),
      })
    },
  }
}

/**
 * 把一次失败压成一句可读的话（nodemailer 抛的通常是带 `message` 的 Error）。
 * @param error - 抛出的任意值。
 * @returns 错误消息；不是 Error 时退回 `String`。
 */
export function failureMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
