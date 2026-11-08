import type { ErrorBody, NotifierConfig, SaveConfigBody, TestMailResponse } from '../shared/protocol.ts'
import type { ConfigStore, UpdateResult } from './config-store.ts'
import { configurationError, problemText, toConfigView } from './config-store.ts'
import { createMailer, failureMessage } from './mailer.ts'
import type { TransportFactory } from './mailer.ts'

/** 测试邮件的固定主题；设置页不需要自己拼。 */
const TEST_SUBJECT = 'dsh-notifier test'

/**
 * `GET/POST /api/notifier.config` 的处理器。
 *
 * 同一个 path 只能注册一条 route，所以 GET/POST 在这里按方法分发，而不是交给
 * Connection 的多条注册（同 path 的第二次 register 会撞车）。
 * @param store - 配置存储。
 * @param request - 已通过 Connection 信任检查的请求。
 * @returns 配置视图；读失败 500。
 */
export async function handleConfig(store: ConfigStore, request: Request): Promise<Response> {
  switch (request.method) {
    case 'GET':
      return await readConfig(store)
    case 'POST':
      return await saveConfig(store, request)
    default:
      return errorResponse(405, { error: 'method not allowed' })
  }
}

/**
 * 读配置并去掉密码。
 * @param store - 配置存储。
 * @returns `ConfigView`；文件损坏或不可读时 500。
 */
async function readConfig(store: ConfigStore): Promise<Response> {
  try {
    return Response.json(toConfigView(await store.read()))
  } catch {
    // 读失败只可能是宿主侧问题：文件损坏或权限不足。路径等细节不返回给浏览器。
    return errorResponse(500, { error: 'failed to read notifier config' })
  }
}

/**
 * 保存配置。密码缺失或空串时由存储层保留旧值。
 * @param store - 配置存储。
 * @param request - body 是 `SaveConfigBody`。
 * @returns 保存后的 `ConfigView`；结构不合法或语义校验失败 400，写盘失败 500。
 */
async function saveConfig(store: ConfigStore, request: Request): Promise<Response> {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    // request.json() 只会因为"请求体不是 JSON"失败；它不碰磁盘，没有别的失败来源。
    return errorResponse(400, { error: 'invalid notifier request body' })
  }

  const saveBody = saveBodyOf(body)
  if (saveBody === undefined) return errorResponse(400, { error: 'invalid notifier config' })

  let result: UpdateResult
  try {
    result = await store.update(saveBody)
  } catch {
    // 写盘失败：权限、磁盘满，或 Windows 上配置文件被别的句柄占着。
    return errorResponse(500, { error: 'failed to save notifier config' })
  }

  if (!result.ok) {
    return errorResponse(400, {
      error: problemText(result.problem),
      field: result.problem.field,
      reason: result.problem.reason,
    })
  }
  return Response.json(toConfigView(result.config))
}

/**
 * 校验 wire 上的请求体结构，并把缺失的 `to`/`cc` 补成空数组。
 * 这里只管类型；字段取值（端口范围、邮箱形状）由 `ConfigStore.update` 校验。
 * @param body - 解析后的请求体。
 * @returns 干净的提交，结构不对时 `undefined`。
 */
function saveBodyOf(body: unknown): SaveConfigBody | undefined {
  if (!isRecord(body)) return undefined
  const smtp = body.smtp
  if (!isRecord(smtp)) return undefined
  const { host, port, secure, user, pass } = smtp
  if (typeof host !== 'string') return undefined
  if (typeof port !== 'number') return undefined
  if (typeof secure !== 'boolean') return undefined
  if (typeof user !== 'string') return undefined
  if (pass !== undefined && typeof pass !== 'string') return undefined

  const to = addressesOf(body.to)
  const cc = addressesOf(body.cc)
  if (to === undefined || cc === undefined) return undefined

  return {
    smtp: { host, port, secure, user, ...(pass === undefined ? {} : { pass }) },
    to,
    cc,
  }
}

/**
 * 读一个收件人列表；缺省表示空列表，出现非字符串项就整份拒绝。
 * @param value - wire 上的 `to` / `cc`。
 * @returns 字符串数组，或结构不对时的 `undefined`。
 */
function addressesOf(value: unknown): readonly string[] | undefined {
  if (value === undefined) return []
  if (!Array.isArray(value)) return undefined
  const addresses: string[] = []
  for (const item of value) {
    if (typeof item !== 'string') return undefined
    addresses.push(item)
  }
  return addresses
}

/**
 * `POST /api/notifier.test` 的处理器：用当前配置发一封固定内容的测试邮件。
 *
 * 主题与正文由 host 写死，只带时间戳，界面不参与内容组装。
 * @param store - 配置存储。
 * @param request - 已通过 Connection 信任检查的请求。
 * @param transportFactory - transport 工厂；测试注入假实现，生产省略。
 * @returns 发信回执；未配置 400，读配置或发信失败 500。
 */
export async function handleTestMail(
  store: ConfigStore,
  request: Request,
  transportFactory?: TransportFactory,
): Promise<Response> {
  if (request.method !== 'POST') return errorResponse(405, { error: 'method not allowed' })

  let config: NotifierConfig
  try {
    config = await store.read()
  } catch {
    // 与配置路由一致：文件损坏或不可读只回报一句人造文案，不把路径带给浏览器。
    return errorResponse(500, { error: 'failed to read notifier config' })
  }

  const problem = configurationError(config)
  if (problem !== null) return errorResponse(400, { error: `notifier is not configured: ${problem}` })

  try {
    const sent = await createMailer(config, transportFactory).send({
      subject: TEST_SUBJECT,
      text: `Sent by dsh-notifier at ${new Date().toISOString()}.\n\n`
        + 'This message confirms that the SMTP settings saved in the dsh-notifier plugin can send mail.',
    })
    const body: TestMailResponse = {
      messageId: sent.messageId,
      accepted: sent.accepted,
      rejected: sent.rejected,
    }
    return Response.json(body)
  } catch (error) {
    // 发信失败的具体原因（DNS、认证、超时）正是设置页最需要看到的东西。
    return errorResponse(500, { error: `failed to send the test email: ${failureMessage(error)}` })
  }
}

/**
 * 检查一个值是不是普通对象（不是数组、不是 null）。
 * @param value - 待检查的值。
 * @returns 是普通对象时 `true`。
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * 生成错误响应。
 * @param status - HTTP 状态码。
 * @param body - 错误体。
 * @returns 该响应。
 */
function errorResponse(status: number, body: ErrorBody): Response {
  return Response.json(body, { status })
}
