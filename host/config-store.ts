import { randomUUID } from 'node:crypto'
import { chmod, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type {
  ConfigProblem,
  ConfigView,
  NotifierConfig,
  SaveConfigBody,
} from '../shared/protocol.ts'

/** 配置文件名；目录由构造参数给出。 */
const FILE_NAME = 'config.json'

/** 邮箱的最小形状检查；不追求 RFC 5322 全集，只挡明显不是地址的输入。 */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** 端口没配置时的默认值：提交端口是 SMTP 的常规服务端口。 */
const DEFAULT_PORT = 587

/** 还没配置过任何东西时的内容。 */
export const EMPTY_CONFIG: NotifierConfig = {
  smtp: { host: '', port: DEFAULT_PORT, secure: false, user: '', pass: '' },
  to: [],
  cc: [],
}

/** `update` 的结果：要么保存后的配置，要么第一条不合法项。 */
export type UpdateResult =
  | { readonly ok: true; readonly config: NotifierConfig }
  | { readonly ok: false; readonly problem: ConfigProblem }

/**
 * `$DSH_HOME/notifier/config.json` 的读写。
 *
 * 读容错（文件不存在就是空配置、缺字段补默认值），写原子（临时文件 + rename）。
 * `read` 只做结构归一、不做取值校验：保存时由 `validateConfig` 拦，发信前由
 * `configurationError` 再兜一次底（旧文件可能被手工改过）。
 */
export class ConfigStore {
  private readonly dir: string
  private readonly file: string
  /**
   * 串行队列：设置页可能同时提交两次，先读旧密码再合并必须整体串行，
   * 否则后一次的"保留旧密码"会读到前一次落盘之前的状态。
   */
  private queue: Promise<void> = Promise.resolve()

  /**
   * @param dir - 配置目录；不存在时在第一次写入前创建。
   */
  constructor(dir: string) {
    this.dir = dir
    this.file = join(dir, FILE_NAME)
  }

  /**
   * 读配置。文件不存在返回 {@link EMPTY_CONFIG}；文件损坏（不是 JSON 对象）抛错。
   * @returns 磁盘上的配置，或空配置。
   */
  async read(): Promise<NotifierConfig> {
    let text: string
    try {
      text = await readFile(this.file, 'utf8')
    } catch (error) {
      // 只有"还没保存过"是可以接受的读失败；权限、目录项损坏等必须冒出去。
      if (isErrorCode(error, 'ENOENT')) return EMPTY_CONFIG
      throw error
    }

    let parsed: unknown
    try {
      parsed = JSON.parse(text)
    } catch (error) {
      // JSON.parse 不碰磁盘也不调外部状态，唯一失败原因就是文件内容不是 JSON。
      throw new Error(`notifier config is not valid JSON: ${this.file}`, { cause: error })
    }
    return coerceConfig(parsed)
  }

  /**
   * 合并并保存一次提交；校验失败时一个字节都不写。
   *
   * 密码语义：`smtp.pass` 缺失或为空串都表示"沿用旧密码"。界面不回显密码，
   * 所以留空提交不能把已有密码清掉；要清空只能删配置文件。
   * @param body - 已通过结构检查的提交。
   * @returns 保存后的配置，或第一条不合法项。
   */
  async update(body: SaveConfigBody): Promise<UpdateResult> {
    const run = this.queue.then(async (): Promise<UpdateResult> => {
      const current = await this.read()
      const next = mergeConfig(current, body)
      const problem = validateConfig(next)
      if (problem !== null) return { ok: false, problem }
      await this.write(next)
      return { ok: true, config: next }
    })
    // 队列本身不携带失败（否则一次写失败会让后续 update 一起 reject），当前调用方仍然拿到它。
    this.queue = run.then(() => undefined, () => undefined)
    return await run
  }

  /**
   * 原子落盘：先写同目录临时文件，再 rename 覆盖。
   * @param config - 已经校验过的配置。
   */
  private async write(config: NotifierConfig): Promise<void> {
    await mkdir(this.dir, { recursive: true })
    const temporary = join(this.dir, `${FILE_NAME}.tmp-${process.pid}-${randomUUID()}`)
    try {
      // mode 在创建时就收紧，避免临时文件有一段可被他人读取的窗口。
      await writeFile(temporary, `${JSON.stringify(config, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 })
      // Windows 没有 POSIX 权限位；其它平台上显式再收一次，部分文件系统会忽略创建时的 mode。
      if (process.platform !== 'win32') {
        try {
          await chmod(temporary, 0o600)
        } catch (error) {
          // 不支持权限位的挂载（例如某些网络盘）不值得让整次保存失败，配置内容更重要。
          if (!isErrorCode(error, 'EPERM') && !isErrorCode(error, 'ENOSYS')) throw error
        }
      }
      await rename(temporary, this.file)
    } catch (error) {
      // 任何一步失败都别留下半写的临时文件；清理失败不掩盖原始错误。
      await rm(temporary, { force: true }).catch(() => undefined)
      throw error
    }
  }
}

/**
 * 把磁盘上的 JSON 归一成 {@link NotifierConfig}：缺字段补默认值，多余字段丢掉。
 * @param value - `JSON.parse` 的结果。
 * @returns 归一后的配置。
 * @throws 顶层不是 JSON 对象时。
 */
function coerceConfig(value: unknown): NotifierConfig {
  if (!isRecord(value)) throw new Error('notifier config must be a JSON object')
  const smtp: Record<string, unknown> = isRecord(value.smtp) ? value.smtp : {}
  return {
    smtp: {
      host: stringField(smtp, 'host', ''),
      port: numberField(smtp, 'port', DEFAULT_PORT),
      secure: booleanField(smtp, 'secure', false),
      user: stringField(smtp, 'user', ''),
      pass: stringField(smtp, 'pass', ''),
    },
    to: stringArray(value.to),
    cc: stringArray(value.cc),
  }
}

/**
 * 合并一次提交。收件地址与主机名做 trim，密码原样保留。
 * @param current - 磁盘上的旧配置。
 * @param body - 本次提交。
 * @returns 待校验的新配置。
 */
function mergeConfig(current: NotifierConfig, body: SaveConfigBody): NotifierConfig {
  return {
    smtp: {
      host: body.smtp.host.trim(),
      port: body.smtp.port,
      secure: body.smtp.secure,
      user: body.smtp.user,
      pass: body.smtp.pass === undefined || body.smtp.pass === '' ? current.smtp.pass : body.smtp.pass,
    },
    to: body.to.map((address) => address.trim()),
    cc: body.cc.map((address) => address.trim()),
  }
}

/**
 * 检查保存前的配置。按字段顺序返回第一条问题；`user`/`pass` 允许为空（有些内网中继不需要登录）。
 * @param config - 待保存的配置。
 * @returns 第一条问题，全部合格时为 `null`。
 */
export function validateConfig(config: NotifierConfig): ConfigProblem | null {
  if (config.smtp.host.trim() === '') return { field: 'smtp.host', reason: 'empty' }
  if (!Number.isInteger(config.smtp.port)) return { field: 'smtp.port', reason: 'not-integer' }
  if (config.smtp.port < 1 || config.smtp.port > 65535) return { field: 'smtp.port', reason: 'out-of-range' }
  if (config.to.length === 0) return { field: 'to', reason: 'no-recipients' }
  const badTo = config.to.findIndex((address) => !EMAIL_PATTERN.test(address.trim()))
  if (badTo !== -1) return { field: `to[${badTo}]`, reason: 'not-email' }
  const badCc = config.cc.findIndex((address) => !EMAIL_PATTERN.test(address.trim()))
  if (badCc !== -1) return { field: `cc[${badCc}]`, reason: 'not-email' }
  return null
}

/**
 * 把一条配置问题写成一句可直接展示的英文短句，后续工具会拼成
 * `notifier is not configured: <这句>`。
 * @param problem - 校验结果。
 * @returns 例如 `missing smtp.host`、`invalid to[0]`。
 */
export function problemText(problem: ConfigProblem): string {
  switch (problem.reason) {
    case 'empty':
    case 'no-recipients':
      return `missing ${problem.field}`
    case 'not-integer':
    case 'out-of-range':
    case 'not-email':
      return `invalid ${problem.field}`
  }
}

/**
 * 判断这份配置能不能直接发信，不能则给出一句话原因。
 *
 * 先列全部缺项（人还没填的字段一次说完），没有缺项时才回到 `validateConfig`
 * 报第一条非法项。工具与测试路由共用这一句，避免两处文案漂移。
 * @param config - 磁盘配置。
 * @returns 例如 `missing smtp.host, to`、`invalid to[0]`；能发信时为 `null`。
 */
export function configurationError(config: NotifierConfig): string | null {
  const missing: string[] = []
  if (config.smtp.host.trim() === '') missing.push('smtp.host')
  if (config.to.length === 0) missing.push('to')
  if (missing.length > 0) return `missing ${missing.join(', ')}`
  const problem = validateConfig(config)
  return problem === null ? null : problemText(problem)
}

/**
 * 去掉密码，得到能安全返回给浏览器的视图。
 * @param config - 磁盘配置。
 * @returns 只有 `hasPassword` 的视图。
 */
export function toConfigView(config: NotifierConfig): ConfigView {
  return {
    smtp: {
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.secure,
      user: config.smtp.user,
      hasPassword: config.smtp.pass !== '',
    },
    to: config.to,
    cc: config.cc,
  }
}

/** 检查一个值是不是普通对象（不是数组、不是 null）。 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** 读字符串字段，类型不对时用默认值。 */
function stringField(source: Record<string, unknown>, key: string, fallback: string): string {
  const value = source[key]
  return typeof value === 'string' ? value : fallback
}

/** 读数字字段，类型不对时用默认值；取值是否合法留给 `validateConfig`。 */
function numberField(source: Record<string, unknown>, key: string, fallback: number): number {
  const value = source[key]
  return typeof value === 'number' ? value : fallback
}

/** 读布尔字段，类型不对时用默认值。 */
function booleanField(source: Record<string, unknown>, key: string, fallback: boolean): boolean {
  const value = source[key]
  return typeof value === 'boolean' ? value : fallback
}

/** 读字符串数组，非字符串项丢掉。 */
function stringArray(value: unknown): readonly string[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is string => typeof item === 'string')
}

/** 检查 Node 文件系统错误的 code。 */
function isErrorCode(error: unknown, code: string): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === code
}
