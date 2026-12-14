/**
 * 发布面自查：package.json、cordis overlay 与构建产物三者必须互相自洽。
 *
 * 这三个文件各自被不同的加载环节读取（bundle 装载、模块表、Client 入口），单独看都对、
 * 拼起来接不上是这类插件最常见的坏法。
 */
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

/** 本插件目录。 */
const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))

/** dsh checkout 根；本插件是 checkout 的 `Workspace/` 下的仓库外插件。 */
const REPO = resolve(ROOT, '..', '..')

/** 模块表基线的事实来源：shell 静态播种的那张表。 */
const PLATFORM_MODULES_FILE = join(REPO, 'packages', 'client', 'web', 'src', 'platform.ts')

/** package.json 的内容；结构由下面的断言逐项校验。 */
const MANIFEST: unknown = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'))

/**
 * 读一段属性路径上的值。
 * @param root - 起点。
 * @param path - 属性名序列。
 * @returns 该位置的值；中途不是对象时 `undefined`。
 */
function at(root: unknown, ...path: readonly string[]): unknown {
  let current = root
  for (const key of path) {
    if (!isRecord(current)) return undefined
    current = current[key]
  }
  return current
}

/**
 * 读一个必填的字符串字段。
 * @param root - 起点。
 * @param path - 属性名序列。
 * @returns 该字符串。
 * @throws 字段不存在或不是字符串时。
 */
function stringAt(root: unknown, ...path: readonly string[]): string {
  const value = at(root, ...path)
  if (typeof value !== 'string') throw new Error(`package.json ${path.join('.')} must be a string`)
  return value
}

/**
 * 检查一个值是不是普通对象。
 * @param value - 待检查的值。
 * @returns 是普通对象时 `true`。
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * 从一段源码里抽出一个数组字面量中的字符串项。
 * @param text - 源码。
 * @param name - 数组常量名。
 * @returns 其中的字符串字面量；找不到该常量时 `undefined`。
 */
function stringArrayOf(text: string, name: string): readonly string[] | undefined {
  const body = new RegExp(`${name}\\s*=\\s*\\[([\\s\\S]*?)\\]`).exec(text)?.[1]
  if (body === undefined) return undefined
  return [...body.matchAll(/'([^']+)'/g)].map((match) => match[1] ?? '')
}

/** 客户端产物的相对路径。 */
const CLIENT_EXPORT = stringAt(MANIFEST, 'exports', './client')

test('manifest：ESM 包，dsh.client 声明为 web，./client 指向已构建的产物', () => {
  assert.equal(stringAt(MANIFEST, 'type'), 'module')
  assert.equal(stringAt(MANIFEST, 'name'), 'dsh-notifier')
  assert.equal(stringAt(MANIFEST, 'dsh', 'client', 'platform'), 'web')
  // loader 按 exports["./client"] serve bundle；文件不存在会在启动时直接失败。
  assert.ok(existsSync(join(ROOT, CLIENT_EXPORT)), `${CLIENT_EXPORT} does not exist`)
  assert.equal(stringAt(MANIFEST, 'exports', './package.json'), './package.json')
})

test('manifest：dsh.bundle.patch 指向真实存在的 overlay', () => {
  const patch = stringAt(MANIFEST, 'dsh', 'bundle', 'patch')
  assert.equal(patch, './notifier.cordis.yml')
  assert.ok(existsSync(join(ROOT, patch)), `${patch} does not exist`)
})

test('bundle：模块表 id 等于 package.json 的 name', () => {
  const bundle = readFileSync(join(ROOT, CLIENT_EXPORT), 'utf8')
  const registered = /__ModuleLoader__\.load\(\{\s*id:\s*"([^"]+)",\s*factory:/.exec(bundle)
  assert.ok(registered !== null, 'bundle does not register a module-table factory')
  assert.equal(registered[1], stringAt(MANIFEST, 'name'))
})

test('bundle：只 require 模块表基线，不夹带任何其它包', () => {
  const bundle = readFileSync(join(ROOT, CLIENT_EXPORT), 'utf8')
  const required = new Set([...bundle.matchAll(/require\("([^"]+)"\)/g)].map((match) => match[1] ?? ''))
  assert.ok(required.size > 0, 'bundle requires nothing at all — React should be an external')

  const baseline = existsSync(PLATFORM_MODULES_FILE)
    ? stringArrayOf(readFileSync(PLATFORM_MODULES_FILE, 'utf8'), 'PLATFORM_MODULES')
    // 插件被复制到 checkout 之外时，退回自建打包脚本里那份 external 清单。
    : stringArrayOf(readFileSync(join(ROOT, 'build', 'build-client.mjs'), 'utf8'), 'BASELINE')
  assert.ok(baseline !== undefined, 'neither the shell baseline nor the bundler baseline was readable')

  // `<package>/client` 是动态 Client 包条目的推荐写法；模块表按去掉 `/client` 后的包名查基线。
  for (const specifier of required) {
    const request = specifier.endsWith('/client') ? specifier.slice(0, -'/client'.length) : specifier
    assert.ok(baseline.includes(request), `bundle requires "${specifier}", which the module-table baseline does not supply`)
  }
})

test('overlay：只插一行，指向本目录里真实存在的 host 入口', () => {
  const overlay = readFileSync(join(ROOT, 'notifier.cordis.yml'), 'utf8')
  const ids = [...overlay.matchAll(/^\s*(?:-\s*)?id:\s*(\S+)\s*$/gm)].map((match) => match[1] ?? '')
  const names = [...overlay.matchAll(/^\s*name:\s*'([^']+)'\s*$/gm)].map((match) => match[1] ?? '')
  assert.deepEqual(ids, ['notifier-host'])
  assert.equal(names.length, 1)

  const entry = names[0] ?? ''
  // 相对路径由 app-boot 锚成 patch 文件所在目录；裸包名会要求 node 解析命中，正是本插件不依赖的东西。
  assert.match(entry, /^\.\.?\//)
  assert.ok(existsSync(resolve(ROOT, entry)), `${entry} does not exist next to the overlay`)
})
