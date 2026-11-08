/**
 * 浏览器半边：设置页（main 面板）与左侧栏入口。
 *
 * 两处注册共用同一个 id（{@link PAGE_ID}）：左侧栏的 `sidebar.panellist` 行按 id 选中
 * main 槽位里同 key 的面板，点击行即打开设置页，不需要我们自己去调 `ctx.layout`。
 */
import type { Context } from '@deepseek-ai/cordis'
import type { ReactNode } from 'react'
import type { PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
// 类型专用：把 ctx.locale 服务的 Context 合并拉进程序。
import type {} from '@deepseek-ai/dsh-client-locale/client'
// 类型专用：`ctx.slots` 与槽位注册由 ui-renderer 声明。
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
// 类型专用：'sidebar.panellist' 的 SlotMap 行由 ui-sidebar 声明。
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
// 类型专用：'main' 槽位的面板 id 品牌。
import type { MainPanelId } from '@deepseek-ai/dsh-client-ui-layout/client'
import { NS, en, zh } from './locale.ts'
import type { NotifierKey } from './locale.ts'
import { NotifierPage } from './page.tsx'

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap {
    /** 邮件通知设置页的文案。 */
    notifier: NotifierKey
  }
}

/** 插件名；与 host 半边一致。 */
export const name = 'notifier'

/** main 面板的 key 与左侧栏行的 id：必须相同，行才选得中面板。 */
const PAGE_ID = 'notifier' as MainPanelId

/** 需要的服务：槽位与文案。页面数据全走 fetch，不需要 layout / connection。 */
export const inject = ['slots', 'locale']

/**
 * 注册设置页与左侧栏入口。
 * @param ctx - 浏览器插件上下文。
 * @returns 无。
 */
export function apply(ctx: Context): void {
  ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'notifier: dictionaries')
  // 左侧栏的 label 是注册期文本，走 thunk 才能跟随语言切换而不重新注册。
  const t = ctx.locale.bind(NS)

  // 设置页是全局面板：不绑会话，props 只有运行时份额与 `t`。
  ctx.slots.inject('main', () => ctx.slots.register({
    name: 'main',
    key: PAGE_ID,
    locale: NS,
  }, NotifierPage))

  ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
    name: 'sidebar.panellist',
    id: PAGE_ID,
    order: 20,
    locale: NS,
    label: () => t('panel'),
  }, NotifierIcon))
}

/**
 * 左侧栏入口的图标：一个信封。
 *
 * 图标集里没有邮件字形（`ui-primitives` 的 icons 只有纸飞机与发送箭头），所以内联 svg；
 * 颜色走 `currentColor`，选中时把描边加粗，尺寸由侧栏给。
 * @param props - 侧栏的图标份额：请求的边长与是否选中。
 * @returns 图标元素。
 */
function NotifierIcon({ size, active }: PropsRuntime<'sidebar.panellist'>): ReactNode {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      strokeWidth={active ? 1.3 : 1}
    >
      <rect x="1.5" y="3" width="13" height="10" rx="1.5" stroke="currentColor" />
      <path d="M2.2 4.1 8 8.4l5.8-4.3" stroke="currentColor" strokeLinejoin="round" />
    </svg>
  )
}
