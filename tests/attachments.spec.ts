import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { MAX_ATTACHMENT_BYTES, resolveAttachments } from '../host/attachments.ts'

/** 1 KB 的倍数，写测试文件用。 */
const KB = 1024

/**
 * 造一个"工作目录 + 目录外目录"的临时根，测试体跑完后清理。
 * @param run - 收到工作目录与目录外目录的测试体。
 * @returns 测试体跑完后删除整个临时根。
 */
async function withRoots(run: (cwd: string, outside: string) => Promise<void>): Promise<void> {
  const root = await mkdtemp(join(tmpdir(), 'notifier-attach-'))
  const cwd = join(root, 'work')
  const outside = join(root, 'outside')
  await mkdir(cwd)
  await mkdir(outside)
  try {
    await run(cwd, outside)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

test('相对路径与工作目录内的绝对路径都能读，name 取文件名、bytes 取真实大小', async () => {
  await withRoots(async (cwd) => {
    await writeFile(join(cwd, 'report.txt'), 'hello', 'utf8')
    await mkdir(join(cwd, 'docs'))
    await writeFile(join(cwd, 'docs', 'data.csv'), 'a,b\n', 'utf8')

    const relative = await resolveAttachments(['report.txt'], cwd)
    assert.equal(relative.length, 1)
    assert.equal(relative[0]?.name, 'report.txt')
    assert.equal(relative[0]?.bytes, 5)
    assert.equal(relative[0]?.content.toString('utf8'), 'hello')

    const absolute = await resolveAttachments([join(cwd, 'docs', 'data.csv')], cwd)
    assert.equal(absolute[0]?.name, 'data.csv')
    assert.equal(absolute[0]?.content.toString('utf8'), 'a,b\n')
  })
})

test('空路径列表返回空结果，不碰磁盘', async () => {
  await withRoots(async (cwd) => {
    assert.deepEqual(await resolveAttachments([], cwd), [])
  })
})

test('相对路径穿越到工作目录之外被拒，消息里带该路径与工作目录', async () => {
  await withRoots(async (cwd, outside) => {
    await writeFile(join(outside, 'secret.txt'), 'secret', 'utf8')
    await assert.rejects(resolveAttachments(['../outside/secret.txt'], cwd), (error: unknown) => {
      assert.ok(error instanceof Error)
      assert.match(error.message, /attachment escapes the working directory: \.\.\/outside\/secret\.txt/)
      assert.match(error.message, /working directory: /)
      return true
    })
  })
})

test('工作目录之外的绝对路径同样被拒', async () => {
  await withRoots(async (cwd, outside) => {
    const target = join(outside, 'secret.txt')
    await writeFile(target, 'secret', 'utf8')
    await assert.rejects(resolveAttachments([target], cwd), /attachment escapes the working directory/)
  })
})

test('工作目录内的 junction 指向外面时同样被拒', async (t) => {
  await withRoots(async (cwd, outside) => {
    await writeFile(join(outside, 'secret.txt'), 'secret', 'utf8')
    try {
      await symlink(outside, join(cwd, 'link'), 'junction')
    } catch {
      // 少数环境不允许建目录链接；越界这件事已经由上面两条路径用例覆盖。
      t.skip('此平台不允许创建目录链接')
      return
    }
    await assert.rejects(resolveAttachments(['link/secret.txt'], cwd), /attachment escapes the working directory/)
  })
})

test('文件不存在时点名该路径', async () => {
  await withRoots(async (cwd) => {
    await assert.rejects(resolveAttachments(['missing.txt'], cwd), /attachment not found: missing\.txt/)
  })
})

test('目标是目录时点名该路径', async () => {
  await withRoots(async (cwd) => {
    await mkdir(join(cwd, 'folder'))
    await assert.rejects(resolveAttachments(['folder'], cwd), /attachment is a directory: folder/)
  })
})

test('空白路径直接被拒', async () => {
  await withRoots(async (cwd) => {
    await assert.rejects(resolveAttachments(['   '], cwd), /attachment path is empty/)
  })
})

test('单个文件超过 20 MB 被拒，消息点名文件与大小', async () => {
  await withRoots(async (cwd) => {
    const bytes = MAX_ATTACHMENT_BYTES + 1
    await writeFile(join(cwd, 'big.bin'), Buffer.alloc(bytes))
    await assert.rejects(
      resolveAttachments(['big.bin'], cwd),
      new RegExp(`attachments total ${bytes} bytes exceed the limit of ${MAX_ATTACHMENT_BYTES} bytes: big\\.bin is ${bytes} bytes`),
    )
  })
})

test('多个文件累计超限时点名触发上限的那个文件', async () => {
  await withRoots(async (cwd) => {
    await writeFile(join(cwd, 'a.bin'), Buffer.alloc(11 * 1024 * KB))
    await writeFile(join(cwd, 'b.bin'), Buffer.alloc(10 * 1024 * KB))
    await assert.rejects(resolveAttachments(['a.bin', 'b.bin'], cwd), (error: unknown) => {
      assert.ok(error instanceof Error)
      assert.match(error.message, /b\.bin is 10485760 bytes/)
      assert.match(error.message, new RegExp(`exceed the limit of ${MAX_ATTACHMENT_BYTES} bytes`))
      return true
    })
  })
})
