/**
 * 附件路径解析与越界校验。
 *
 * 模型只能给路径字符串，落盘位置必须被限制在会话工作目录里：相对路径按工作目录解析，
 * 绝对路径也只在工作目录内才放行。判定全部基于 `realpath`，所以符号链接/junction 指到
 * 外面同样会被挡住。
 */
import { readFile, realpath, stat } from 'node:fs/promises'
import { basename, isAbsolute, relative, resolve, sep } from 'node:path'

/** 单封邮件的附件总字节上限（20 MB）。 */
export const MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024

/** 一个已读进内存的附件。 */
export interface ResolvedAttachment {
  /** 文件名（不含目录），直接当邮件里的附件名。 */
  readonly name: string
  /** 文件字节数。 */
  readonly bytes: number
  /** 文件内容。 */
  readonly content: Buffer
}

/**
 * 解析并读取一组附件。
 *
 * 任何一条失败都整体拒绝：绝不发出一封少附件的邮件。
 * @param paths - 模型给的路径；相对路径按 `cwd` 解析，绝对路径保留。
 * @param cwd - 会话工作目录（绝对路径）。
 * @returns 按入参顺序的附件列表；空入参返回空列表。
 * @throws 路径为空、文件不存在、是目录、不是普通文件、越界、总量超限。
 */
export async function resolveAttachments(paths: readonly string[], cwd: string): Promise<readonly ResolvedAttachment[]> {
  if (paths.length === 0) return []
  // 先把根规范化：Windows 的短路径与 macOS 的 /var 别名都会让后面的比较误判。
  const root = await realpath(cwd)
  const resolved: ResolvedAttachment[] = []
  let total = 0
  for (const path of paths) {
    const given = path.trim()
    if (given === '') throw new Error('attachment path is empty')
    const target = isAbsolute(given) ? given : resolve(root, given)
    const real = await realOf(target, given)
    assertInside(root, real, given)
    const info = await stat(real)
    if (info.isDirectory()) throw new Error(`attachment is a directory: ${given}`)
    if (!info.isFile()) throw new Error(`attachment is not a regular file: ${given}`)
    // 先用 stat 的大小判上限，超大文件不会被读进内存。
    total += info.size
    if (total > MAX_ATTACHMENT_BYTES) {
      throw new Error(
        `attachments total ${total} bytes exceed the limit of ${MAX_ATTACHMENT_BYTES} bytes: `
        + `${basename(real)} is ${info.size} bytes`,
      )
    }
    resolved.push({ name: basename(real), bytes: info.size, content: await readFile(real) })
  }
  return resolved
}

/**
 * 取真实路径；"不存在"翻译成点名该路径的错误。
 * @param target - 待解析的绝对路径。
 * @param given - 模型原本给的路径，用于报错文案。
 * @returns realpath 之后的绝对路径。
 * @throws 文件不存在时；权限等其它错误原样抛出。
 */
async function realOf(target: string, given: string): Promise<string> {
  try {
    return await realpath(target)
  } catch (error) {
    if (isErrorCode(error, 'ENOENT')) throw new Error(`attachment not found: ${given}`, { cause: error })
    throw error
  }
}

/**
 * 断言真实路径仍在工作目录里。
 *
 * `relative` 而不是字符串前缀比较：`..foo` 这种合法文件名不会被误杀，跨盘符时
 * `relative` 返回绝对路径，`isAbsolute` 兜住。
 * @param root - 已 realpath 的工作目录。
 * @param real - 已 realpath 的目标。
 * @param given - 模型原本给的路径，用于报错文案。
 * @throws 目标在工作目录之外时，消息里带上该路径与工作目录。
 */
function assertInside(root: string, real: string, given: string): void {
  const inside = relative(root, real)
  // `inside === ''` 表示目标就是工作目录本身：它必然被后面的 stat 当成目录拒掉，
  // 那里报"是目录"比这里报"越界"更准确。
  if (inside === '') return
  if (inside === '..' || inside.startsWith(`..${sep}`) || isAbsolute(inside)) {
    throw new Error(`attachment escapes the working directory: ${given} (working directory: ${root})`)
  }
}

/** 检查 Node 文件系统错误的 code。 */
function isErrorCode(error: unknown, code: string): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === code
}
