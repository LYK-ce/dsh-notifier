import { join } from 'node:path'
import type { Context } from '@deepseek-ai/cordis'
// 类型专用：把 ctx.connection / ctx.tools / ctx.workingDirectory 的声明拉进程序；运行时不产生 import。
import type {} from '@deepseek-ai/dsh-client-connection'
import type {} from '@deepseek-ai/dsh-tools'
import type {} from '@deepseek-ai/dsh-working-directory'
import { resolveDshHome } from '@deepseek-ai/dsh-home-paths'
import { CONFIG_PATH, TEST_PATH } from '../shared/protocol.ts'
import { ConfigStore } from './config-store.ts'
import { handleConfig, handleTestMail } from './routes.ts'
import { createEmailSendTool } from './tool.ts'

export const name = 'notifier'
export const inject = ['connection', 'tools', 'workingDirectory']

/** 插件配置。 */
export interface Config {
  /** 配置目录；默认 `<dsh home>/notifier`，测试用它避开真实 `$DSH_HOME`。 */
  readonly dataDir?: string
}

/**
 * 挂配置路由、测试发信路由与 `email_send` 工具。
 * @param ctx - 宿主上下文。
 * @param config - 可选的配置目录覆盖。
 * @returns 无。
 */
export function apply(ctx: Context, config: Config = {}): void {
  const dataDir = config.dataDir ?? join(resolveDshHome(), 'notifier')
  const store = new ConfigStore(dataDir)
  ctx.effect(() => ctx.connection.fetch.register({
    path: CONFIG_PATH,
    methods: ['GET', 'POST'],
    requestBody: 'buffered',
    fetch: (request) => handleConfig(store, request),
  }), 'notifier: config route')
  ctx.effect(() => ctx.connection.fetch.register({
    path: TEST_PATH,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: (request) => handleTestMail(store, request),
  }), 'notifier: test route')
  // tools.register 自己就是注册即效应（先例 sensei 与 packages/todo/tool-todo/src/index.ts），不重复包一层。
  ctx.tools.register(createEmailSendTool({ store, workingDirectory: ctx.workingDirectory }))
}
