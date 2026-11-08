/**
 * 前后端共用的路由路径与 wire 类型。
 *
 * 这里只放两侧都要读的东西：路由常量与请求/响应字段。密码只存在于 host 侧
 * 的磁盘配置里，`ConfigView` 用 `hasPassword` 代替明文。
 */

/** 读取/保存插件配置的 exact Fetch route。 */
export const CONFIG_PATH = '/api/notifier.config'

/** 用当前配置发一封测试邮件的 exact Fetch route。 */
export const TEST_PATH = '/api/notifier.test'

/** 配置不合法的原因。 */
export type ConfigProblemReason =
  | 'empty'
  | 'not-integer'
  | 'out-of-range'
  | 'no-recipients'
  | 'not-email'

/** 一条结构化的配置问题；`field` 形如 `smtp.host`、`to[0]`。 */
export interface ConfigProblem {
  /** 出问题的字段路径。 */
  readonly field: string
  /** 为什么不合格。 */
  readonly reason: ConfigProblemReason
}

/** 落盘的 SMTP 配置，含密码明文。 */
export interface SmtpConfig {
  /** SMTP 服务器主机名。 */
  readonly host: string
  /** SMTP 端口，1..65535。 */
  readonly port: number
  /** 是否直接走 TLS（隐式 TLS）；STARTTLS 时填 false。 */
  readonly secure: boolean
  /** SMTP 登录名。 */
  readonly user: string
  /** SMTP 密码明文；只存在于磁盘与 host 内存，绝不出现在响应里。 */
  readonly pass: string
}

/** 落盘的完整配置。 */
export interface NotifierConfig {
  /** SMTP 连接参数。 */
  readonly smtp: SmtpConfig
  /** 收件人；agent 不能指定。 */
  readonly to: readonly string[]
  /** 抄送。 */
  readonly cc: readonly string[]
}

/** 给界面的 SMTP 视图：没有密码，只有"有没有设过"。 */
export interface SmtpView {
  /** SMTP 服务器主机名。 */
  readonly host: string
  /** SMTP 端口。 */
  readonly port: number
  /** 是否隐式 TLS。 */
  readonly secure: boolean
  /** SMTP 登录名。 */
  readonly user: string
  /** 磁盘上是否已存有非空密码。 */
  readonly hasPassword: boolean
}

/** `GET /api/notifier.config` 的响应，也是保存后的响应。 */
export interface ConfigView {
  /** SMTP 参数视图。 */
  readonly smtp: SmtpView
  /** 收件人。 */
  readonly to: readonly string[]
  /** 抄送。 */
  readonly cc: readonly string[]
}

/** `POST /api/notifier.config` 的 SMTP 部分。 */
export interface SaveSmtpBody {
  /** SMTP 服务器主机名。 */
  readonly host: string
  /** SMTP 端口。 */
  readonly port: number
  /** 是否隐式 TLS。 */
  readonly secure: boolean
  /** SMTP 登录名。 */
  readonly user: string
  /** 新密码；缺失或空串表示沿用已存的密码。 */
  readonly pass?: string
}

/** `POST /api/notifier.config` 的请求体；缺失的收件人列表按空数组处理。 */
export interface SaveConfigBody {
  /** SMTP 参数。 */
  readonly smtp: SaveSmtpBody
  /** 收件人；缺省时按空数组提交，随后校验会以 `missing to` 拒绝。 */
  readonly to: readonly string[]
  /** 抄送；缺省时按空数组处理。 */
  readonly cc: readonly string[]
}

/** `POST /api/notifier.test` 成功后的响应。 */
export interface TestMailResponse {
  /** 服务器分配的 message id；服务器没给时为空串。 */
  readonly messageId: string
  /** 被接收的收件人。 */
  readonly accepted: readonly string[]
  /** 被拒收的收件人。 */
  readonly rejected: readonly string[]
}

/** 错误响应的公共字段。 */
export interface ErrorBody {
  /** 人类可读的错误说明。 */
  readonly error: string
  /** 语义校验失败时出问题的字段。 */
  readonly field?: string
  /** 语义校验失败的原因。 */
  readonly reason?: ConfigProblemReason
}
