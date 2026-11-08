/**
 * nodemailer 7 的本地类型声明。
 *
 * 上游包不自带 `.d.ts`，本仓库也不引入 `@types/nodemailer`，所以这里只声明本插件
 * 实际用到的那一小块。字段刻意收窄：`accepted`/`rejected` 按纯地址字符串处理，
 * 因为本插件只往 `to`/`cc` 里放配置好的字符串地址，nodemailer 对字符串收件人回的就是字符串。
 *
 * 若哪天真装上了 `@types/nodemailer`，这个文件必须删掉，否则同一个模块会有两份声明。
 */
declare module 'nodemailer' {
  /** SMTP 登录参数。 */
  export interface SmtpAuth {
    /** SMTP 登录名。 */
    readonly user: string
    /** SMTP 密码。 */
    readonly pass: string
  }

  /** 建 transport 需要的 SMTP 参数子集。 */
  export interface SmtpTransportOptions {
    /** 服务器主机名。 */
    readonly host: string
    /** 端口。 */
    readonly port: number
    /** 是否直接走隐式 TLS。 */
    readonly secure: boolean
    /** 登录参数；中继不需要登录时省略。 */
    readonly auth?: SmtpAuth
    /** 建连超时（毫秒）。 */
    readonly connectionTimeout?: number
    /** 等 SMTP 问候的超时（毫秒）。 */
    readonly greetingTimeout?: number
    /** socket 空闲超时（毫秒）。 */
    readonly socketTimeout?: number
  }

  /** 一个附件的文件名与内容。 */
  export interface SendMailAttachment {
    /** 展示在邮件里的文件名。 */
    readonly filename: string
    /** 文件内容。 */
    readonly content: Buffer
  }

  /** 一封待发邮件里本插件会填的字段。 */
  export interface SendMailMessage {
    /** 发件人；省略时由 transport 的默认值决定。 */
    readonly from?: string
    /** 收件人。 */
    readonly to: readonly string[]
    /** 抄送。 */
    readonly cc: readonly string[]
    /** 主题。 */
    readonly subject: string
    /** 纯文本正文。 */
    readonly text: string
    /** 附件。 */
    readonly attachments?: readonly SendMailAttachment[]
  }

  /** 发信回执里本插件用到的字段；服务器没给 `messageId` 时为空。 */
  export interface SentMessageInfo {
    /** 服务器分配的 message id。 */
    readonly messageId?: string
    /** 被接收的收件人。 */
    readonly accepted?: readonly string[]
    /** 被拒收的收件人。 */
    readonly rejected?: readonly string[]
  }

  /** 一个可发信的 transport。 */
  export interface Transporter {
    /**
     * 发一封邮件。
     * @param message - 邮件内容。
     * @returns 服务器回执。
     */
    sendMail(message: SendMailMessage): Promise<SentMessageInfo>
  }

  /**
   * 按 SMTP 参数建一个 transport；建立时不连接，第一次发信才连。
   * @param options - SMTP 参数。
   * @returns 该 transport。
   */
  export function createTransport(options: SmtpTransportOptions): Transporter
}
