/**
 * 接线自查：把构建产物放进一个假的模块表 + 假 ctx 里执行 `apply`，
 * 断言 main 面板与 sidebar.panellist 两条注册确实发出去了、且 id 对得上。
 *
 * 这里只跑注册，不渲染组件：bundle 里的 React / primitives 绑定都在组件函数内部才被读取，
 * 所以空的 `require` 返回值就够；真要渲染得先装 React，而本包只声明它的类型。
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import vm from 'node:vm'

/** 本插件目录。 */
const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))

/** 构建产物。 */
const BUNDLE = join(ROOT, 'lib', 'client.js')

/** 模块表登记的工厂。 */
interface Registration {
  /** 模块表 id。 */
  readonly id: string
  /**
   * 模块工厂。
   * @param require - 模块表给的同步 require。
   * @returns 模块导出。
   */
  readonly factory: (require: (specifier: string) => unknown) => unknown
}

/** 一次槽位注册的记录。 */
interface SlotCall {
  /** 注册所在的槽位名（由外层的 inject 提供）。 */
  readonly slot: string
  /** 注册选项。 */
  readonly options: Record<string, unknown>
  /** 注册的组件。 */
  readonly component: unknown
}

/** 假 ctx 的调用记录。 */
interface Recordings {
  readonly id: string
  readonly exported: Record<string, unknown>
  readonly required: readonly string[]
  readonly dictionaries: readonly { readonly ns: string; readonly dicts: Record<string, unknown> }[]
  readonly injected: readonly string[]
  readonly slots: readonly SlotCall[]
  readonly effects: readonly string[]
}

/**
 * 在假环境里加载 bundle 并执行一次 `apply`。
 * @returns 所有被调用的注册。
 */
function loadClient(): Recordings {
  const required: string[] = []
  const dictionaries: { ns: string; dicts: Record<string, unknown> }[] = []
  const injected: string[] = []
  const slots: SlotCall[] = []
  const effects: string[] = []
  let slot = ''

  const windowStub = {
    __ModuleLoader__: {
      /**
       * 模块表在 script 求值时立即收到工厂。
       * @param registration - bundle 的登记。
       */
      load(registration: unknown): void {
        received = registrationOf(registration)
      },
    },
  }
  let received: Registration | undefined

  vm.runInNewContext(readFileSync(BUNDLE, 'utf8'), { window: windowStub })
  if (received === undefined) throw new Error('bundle did not call window.__ModuleLoader__.load')

  const registration = received
  const exported = registration.factory((specifier) => {
    required.push(specifier)
    // 空的实现够用：组件函数体内的属性访问不会在注册期发生。
    return {}
  })
  if (!isRecord(exported)) throw new Error('bundle did not return a module object')

  const ctx = {
    effect(fn: () => unknown, label: string): () => void {
      effects.push(label)
      const cleanup = fn()
      return typeof cleanup === 'function' ? () => { cleanup() } : () => {}
    },
    locale: {
      register(ns: string, dicts: unknown): () => void {
        if (!isRecord(dicts)) throw new Error('dictionaries must be an object')
        dictionaries.push({ ns, dicts })
        return () => {}
      },
      bind(_ns: string): (key: string) => string {
        return (key) => key
      },
    },
    slots: {
      inject(name: string, factory: () => unknown): () => void {
        injected.push(name)
        slot = name
        try {
          factory()
        } finally {
          slot = ''
        }
        return () => {}
      },
      register(options: unknown, component: unknown): () => void {
        if (!isRecord(options)) throw new Error('slot register options must be an object')
        slots.push({ slot, options, component })
        return () => {}
      },
    },
  }

  const apply = exported.apply
  if (typeof apply !== 'function') throw new Error('bundle exports no apply function')
  apply(ctx)

  return {
    id: registration.id,
    exported,
    required,
    dictionaries,
    injected,
    slots,
    effects,
  }
}

/** 一份加载结果；bundle 是纯注册，加载两次得到同一组记录。 */
const client = loadClient()

test('bundle：以 package.json 的 name 登记，并导出 name / inject / apply', () => {
  assert.equal(client.id, 'dsh-notifier')
  assert.equal(client.exported.name, 'notifier')
  const inject = client.exported.inject
  assert.ok(Array.isArray(inject), 'bundle exports no inject array')
  // 数组来自 vm 的 realm，先搬回本 realm 再比较，避免原型不同导致的深比较失败。
  assert.deepEqual([...inject], ['slots', 'locale'])
  assert.equal(typeof client.exported.apply, 'function')
})

test('bundle：只 require 基线模块，且都在注册期就解析', () => {
  // esbuild 按源文件各发一次 jsx-runtime 的 require，这里去重后比对模块集合。
  assert.deepEqual([...new Set(client.required)].toSorted(), [
    '@deepseek-ai/dsh-client-ui-primitives',
    'react',
    'react/jsx-runtime',
  ])
})

test('locale：注册 notifier 命名空间，zh / en 两份字典', () => {
  assert.equal(client.dictionaries.length, 1)
  const entry = client.dictionaries[0]
  assert.equal(entry?.ns, 'notifier')
  const zh = entry?.dicts.zh
  const en = entry?.dicts.en
  assert.ok(isRecord(zh))
  assert.ok(isRecord(en))
  assert.deepEqual(Object.keys(en).toSorted(), Object.keys(zh).toSorted())
})

test('slots：main 与 sidebar.panellist 各注册一次，且共用 id notifier', () => {
  assert.deepEqual(client.injected, ['main', 'sidebar.panellist'])
  assert.equal(client.slots.length, 2)

  const main = client.slots[0]
  assert.equal(main?.slot, 'main')
  assert.equal(main?.options.name, 'main')
  assert.equal(main?.options.key, 'notifier')
  assert.equal(main?.options.locale, 'notifier')
  assert.equal(typeof main?.component, 'function')

  const panel = client.slots[1]
  assert.equal(panel?.slot, 'sidebar.panellist')
  assert.equal(panel?.options.name, 'sidebar.panellist')
  // 行 id 必须等于 main 的 key，否则点行选不中面板。
  assert.equal(panel?.options.id, main?.options.key)
  assert.equal(panel?.options.order, 20)
  assert.equal(panel?.options.locale, 'notifier')
  assert.equal(typeof panel?.component, 'function')

  // label 是 thunk：语言切换时重新求值，t 被假实现折叠成键名。
  const label = panel?.options.label
  assert.equal(typeof label, 'function')
  if (typeof label !== 'function') throw new Error('panel label must be a thunk')
  assert.equal(label(), 'panel')
})

test('effects：字典注册走 effect，随插件卸载回收', () => {
  assert.deepEqual(client.effects, ['notifier: dictionaries'])
})

/**
 * 校验模块表登记。
 * @param value - `load` 收到的登记。
 * @returns 登记。
 */
function registrationOf(value: unknown): Registration {
  if (!isRecord(value)) throw new Error('client bundle registered a non-object')
  const { id, factory } = value
  if (typeof id !== 'string') throw new Error('client bundle registration has no id')
  if (typeof factory !== 'function') throw new Error('client bundle registration has no factory')
  return { id, factory: (load: (specifier: string) => unknown): unknown => factory(load) }
}

/**
 * 检查一个值是不是普通对象。
 * @param value - 待检查的值。
 * @returns 是普通对象时 `true`。
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
