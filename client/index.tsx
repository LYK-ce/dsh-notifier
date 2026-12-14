/**
 * 浏览器半边：全局设置弹窗里的「邮件通知」栏目。
 *
 * 设置弹窗把 `settings.section` 的每个条目渲染成一个导航项与一页内容，
 * `order` 决定导航里的位置（账号 -10、通用 0、模型 10、内置插件 15、Agent 预设 20）。
 * 页面数据全走 fetch 打本插件自己的路由，所以 `inject` 只需要槽位与文案。
 */
import type { Context } from '@deepseek-ai/cordis'
// 类型专用：把 ctx.locale 服务的 Context 合并拉进程序。
import type {} from '@deepseek-ai/dsh-client-locale/client'
// 类型专用：`ctx.slots` 与槽位注册由 ui-renderer 声明。
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
// 类型专用：'settings.section' 的 SlotMap 行由 ui-settings 声明。
import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
import { NS, en, zh } from './locale.ts'
import type { NotifierKey } from './locale.ts'
import { NotifierPage } from './page.tsx'

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface LocaleNamespaceMap {
    /** 邮件通知设置栏目的文案。 */
    notifier: NotifierKey
  }
}

/** 插件名；与 host 半边一致。 */
export const name = 'notifier'

/** 设置栏目 id：导航项的身份，也是设置弹窗按 `only` 过滤的 key。 */
const SECTION_ID = 'notifier'

/** 需要的服务：槽位与文案。页面数据全走 fetch，不需要 layout / connection。 */
export const inject = ['slots', 'locale']

/**
 * 把设置页注册成全局设置里的一个栏目。
 * @param ctx - 浏览器插件上下文。
 * @returns 无。
 */
export function apply(ctx: Context): void {
  ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'notifier: dictionaries')
  // 导航文案是注册期文本，走 thunk 才能跟随语言切换而不重新注册。
  const t = ctx.locale.bind(NS)

  ctx.slots.inject('settings.section', () => ctx.slots.register({
    name: 'settings.section',
    id: SECTION_ID,
    order: 30,
    locale: NS,
    label: () => t('panel'),
  }, NotifierPage))
}
