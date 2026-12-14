/**
 * 设置页：SMTP 参数与固定收件人。
 *
 * 数据只走 shared/protocol.ts 里的两条 exact Fetch route。打开时 GET 一次填充表单，
 * 保存与测试各发一次 POST；响应体是网络边界，逐字段校验后才进入组件状态。
 *
 * 这个自建 bundle 不带样式注入，所以只用内联 style 与 `--dsw-*` 令牌，不用 CSS Modules。
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { Button, Input, Switch } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { PropsLocale, PropsRuntime, TranslateNS } from '@deepseek-ai/dsh-client-ui-slots/client'
import { CONFIG_PATH, TEST_PATH } from '../shared/protocol.ts'
import type { ConfigProblemReason, ConfigView, ErrorBody, SaveConfigBody, TestMailResponse } from '../shared/protocol.ts'

/** 页面拿到的完整 props：设置栏目的运行时份额加本命名空间的文案座位。 */
export type NotifierPageProps = PropsRuntime<'settings.section'> & PropsLocale<'notifier'>

/** 表单草稿。`port` 用字符串：输入框允许中间态，提交前才转数字。 */
interface Draft {
  host: string
  port: string
  secure: boolean
  user: string
  pass: string
  to: string
  cc: string
}

/** 初始加载状态机。 */
type LoadState =
  | { readonly status: 'loading' }
  | { readonly status: 'ready' }
  | { readonly status: 'failed'; readonly message: string }

/** 保存状态机。 */
type SaveState =
  | { readonly status: 'idle' }
  | { readonly status: 'saving' }
  | { readonly status: 'saved' }
  | { readonly status: 'failed'; readonly message: string }

/** 测试发信状态机；`ok` 与 `failed` 都由 handler 拼好可展示的一句话。 */
type TestState =
  | { readonly status: 'idle' }
  | { readonly status: 'sending' }
  | { readonly status: 'ok'; readonly message: string }
  | { readonly status: 'failed'; readonly message: string }

/** 页面样式；只用令牌，亮暗主题都跟随宿主。 */
const styles = {
  page: {
    boxSizing: 'border-box',
    width: '100%',
    height: '100%',
    minWidth: 0,
    minHeight: 0,
    overflow: 'auto',
    background: 'var(--dsw-alias-bg-base, #ffffff)',
    color: 'var(--dsw-alias-label-primary, #1e1e1e)',
    fontSize: 14,
    lineHeight: 1.6,
  },
  content: {
    boxSizing: 'border-box',
    width: '100%',
    maxWidth: 720,
    margin: '0 auto',
    padding: '28px clamp(24px, 4vw, 48px) 48px',
  },
  title: { margin: '0 0 6px', fontSize: 20, fontWeight: 600 },
  description: { margin: '0 0 28px', color: 'var(--dsw-alias-label-secondary, #4a4a4a)' },
  section: { marginBottom: 28 },
  sectionTitle: {
    margin: '0 0 14px',
    fontSize: 12,
    fontWeight: 600,
    letterSpacing: '0.04em',
    textTransform: 'uppercase',
    color: 'var(--dsw-alias-label-secondary, #4a4a4a)',
  },
  field: { display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 14 },
  label: { fontSize: 13, color: 'var(--dsw-alias-label-secondary, #4a4a4a)' },
  row: { display: 'flex', gap: 20, flexWrap: 'wrap' },
  rowField: { display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 14 },
  textarea: {
    boxSizing: 'border-box',
    width: '100%',
    minHeight: 76,
    padding: '8px 10px',
    border: '1px solid var(--dsw-alias-border-l2, #d0d0d0)',
    borderRadius: 6,
    background: 'var(--dsw-alias-bg-layer-1, #ffffff)',
    color: 'inherit',
    font: 'inherit',
    resize: 'vertical',
  },
  hint: { fontSize: 12, color: 'var(--dsw-alias-label-tertiary, #6b6b6b)' },
  actions: { display: 'flex', gap: 12, marginTop: 4 },
  status: { minHeight: 22, marginTop: 16, fontSize: 13 },
  ok: { color: 'var(--dsw-alias-state-success-primary, #1a7f37)' },
  bad: { color: 'var(--dsw-alias-state-error-primary, #c62828)' },
  muted: { color: 'var(--dsw-alias-label-tertiary, #6b6b6b)' },
  footer: { marginTop: 36, fontSize: 12, color: 'var(--dsw-alias-label-tertiary, #6b6b6b)' },
} satisfies Record<string, CSSProperties>

/** 还没加载到配置时的空草稿。 */
const EMPTY_DRAFT: Draft = { host: '', port: '', secure: false, user: '', pass: '', to: '', cc: '' }

/**
 * 渲染设置页。
 * @param props - main 面板的运行时份额与 `t`。
 * @returns 设置页。
 */
export function NotifierPage(props: NotifierPageProps): ReactNode {
  const { t } = props
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT)
  const [hasPassword, setHasPassword] = useState(false)
  const [load, setLoad] = useState<LoadState>({ status: 'loading' })
  const [save, setSave] = useState<SaveState>({ status: 'idle' })
  const [test, setTest] = useState<TestState>({ status: 'idle' })
  /** 还在飞的那次 GET；重新加载与卸载都会中止它。 */
  const inFlight = useRef<AbortController | null>(null)
  /**
   * 最新一次渲染的 `t`。语言切换会给 `t` 换一个新引用，而首屏加载只该跑一次：
   * 让加载回调依赖 `t` 会在切语言时重新 GET 并清掉用户还没保存的编辑。
   */
  const translate = useRef(t)
  useEffect(() => {
    translate.current = t
  })

  /**
   * 把 host 的视图填进表单，并清掉上一次保存 / 测试留在页面上的结果。
   * @param view - host 返回的配置视图。
   */
  const applyView = useCallback((view: ConfigView): void => {
    setDraft(draftOf(view))
    setHasPassword(view.smtp.hasPassword)
    setSave({ status: 'idle' })
    setTest({ status: 'idle' })
  }, [])

  /** 拉一次配置并填表；失败时保留错误文案，页面上给一个重试按钮。 */
  const loadConfig = useCallback((): void => {
    const tr = translate.current
    inFlight.current?.abort()
    const controller = new AbortController()
    inFlight.current = controller
    setLoad({ status: 'loading' })
    void (async () => {
      let response: Response
      try {
        response = await fetch(CONFIG_PATH, { signal: controller.signal })
      } catch (error) {
        if (controller.signal.aborted) return
        setLoad({ status: 'failed', message: tr('status.loadFailed', { reason: tr('error.request', { reason: reasonOf(error) }) }) })
        return
      }
      if (!response.ok) {
        const payload = await readJson(response)
        if (controller.signal.aborted) return
        setLoad({ status: 'failed', message: tr('status.loadFailed', { reason: failureReason(tr, response.status, payload) }) })
        return
      }
      const payload = await readJson(response)
      if (controller.signal.aborted) return
      try {
        applyView(parseConfigView(payload))
        setLoad({ status: 'ready' })
      } catch (error) {
        if (controller.signal.aborted) return
        setLoad({ status: 'failed', message: tr('status.loadFailed', { reason: reasonOf(error) }) })
      }
    })()
  }, [applyView])

  useEffect(() => {
    loadConfig()
    return () => {
      inFlight.current?.abort()
    }
  }, [loadConfig])

  /**
   * 改草稿的若干字段。
   * @param patch - 本次改动的字段。
   */
  const update = (patch: Partial<Draft>): void => {
    setDraft((current) => ({ ...current, ...patch }))
  }

  /** 保存表单；端口在本地先做一次范围预检，语义校验仍以 host 为准。 */
  const submit = (): void => {
    const port = Number(draft.port.trim())
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      setSave({
        status: 'failed',
        message: t('status.saveFailed', { reason: t('error.outOfRange', { field: 'smtp.port' }) }),
      })
      return
    }
    setSave({ status: 'saving' })
    setTest({ status: 'idle' })
    const body: SaveConfigBody = {
      smtp: { host: draft.host, port, secure: draft.secure, user: draft.user, pass: draft.pass },
      to: splitAddresses(draft.to),
      cc: splitAddresses(draft.cc),
    }
    void (async () => {
      let response: Response
      try {
        response = await fetch(CONFIG_PATH, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
        })
      } catch (error) {
        setSave({ status: 'failed', message: t('status.saveFailed', { reason: t('error.request', { reason: reasonOf(error) }) }) })
        return
      }
      if (!response.ok) {
        const payload = await readJson(response)
        setSave({ status: 'failed', message: t('status.saveFailed', { reason: failureReason(t, response.status, payload) }) })
        return
      }
      const payload = await readJson(response)
      // 密码不回显：提交成功后清空输入框，占位提示按"已经存过"处理。
      setDraft((current) => ({ ...current, pass: '' }))
      try {
        setHasPassword(parseConfigView(payload).smtp.hasPassword)
      } catch {
        // 保存本身已经成功，只是回包结构不可信：按刚提交的内容推断有没有密码，不把这次保存说成失败。
        setHasPassword(draft.pass !== '' || hasPassword)
      }
      setSave({ status: 'saved' })
    })()
  }

  /** 用已保存的配置发一封固定内容的测试邮件；结果照实写在页面上。 */
  const sendTest = (): void => {
    setTest({ status: 'sending' })
    void (async () => {
      let response: Response
      try {
        response = await fetch(TEST_PATH, { method: 'POST' })
      } catch (error) {
        setTest({ status: 'failed', message: t('status.testFailed', { reason: t('error.request', { reason: reasonOf(error) }) }) })
        return
      }
      const payload = await readJson(response)
      if (!response.ok) {
        setTest({ status: 'failed', message: t('status.testFailed', { reason: failureReason(t, response.status, payload) }) })
        return
      }
      try {
        const sent = parseTestMail(payload)
        setTest({
          status: 'ok',
          message: t('status.testSent', { accepted: sent.accepted.length, rejected: sent.rejected.length }),
        })
      } catch {
        // 邮件已经发出去了，只是回执结构不可信：报成功但不编造收发地址数量。
        setTest({ status: 'ok', message: t('status.testSentPlain') })
      }
    })()
  }

  return (
    <section style={styles.page} aria-label={t('panel')}>
      <div style={styles.content}>
        <h1 style={styles.title}>{t('page.title')}</h1>
        <p style={styles.description}>{t('page.description')}</p>

        {load.status === 'loading' && <p style={styles.muted}>{t('status.loading')}</p>}

        {load.status === 'failed' && (
          <div>
            <p style={styles.bad}>{load.message}</p>
            <Button variant="outline" onClick={loadConfig}>{t('action.reload')}</Button>
          </div>
        )}

        {load.status === 'ready' && (
          <>
            <section style={styles.section}>
              <h2 style={styles.sectionTitle}>{t('section.smtp')}</h2>
              <Field label={t('smtp.host')}>
                <Input
                  value={draft.host}
                  placeholder={t('smtp.host.placeholder')}
                  spellCheck={false}
                  onChange={(event) => { update({ host: event.target.value }) }}
                />
              </Field>
              <div style={styles.row}>
                <div style={{ ...styles.rowField, width: 140 }}>
                  <span style={styles.label}>{t('smtp.port')}</span>
                  <Input
                    value={draft.port}
                    placeholder={t('smtp.port.placeholder')}
                    inputMode="numeric"
                    onChange={(event) => { update({ port: event.target.value }) }}
                  />
                </div>
                <div style={styles.rowField}>
                  <span style={styles.label}>{t('smtp.secure')}</span>
                  <div style={{ paddingTop: 6 }}>
                    <Switch
                      checked={draft.secure}
                      label={t('smtp.secure')}
                      onChange={(next) => { update({ secure: next }) }}
                    />
                  </div>
                </div>
              </div>
              <Field label={t('smtp.user')}>
                <Input
                  value={draft.user}
                  placeholder={t('smtp.user.placeholder')}
                  spellCheck={false}
                  autoComplete="off"
                  onChange={(event) => { update({ user: event.target.value }) }}
                />
              </Field>
              <Field label={t('smtp.pass')}>
                <Input
                  type="password"
                  value={draft.pass}
                  placeholder={hasPassword ? t('smtp.pass.saved') : t('smtp.pass.empty')}
                  autoComplete="new-password"
                  onChange={(event) => { update({ pass: event.target.value }) }}
                />
              </Field>
            </section>

            <section style={styles.section}>
              <h2 style={styles.sectionTitle}>{t('section.recipients')}</h2>
              <Field label={t('recipients.to')} hint={t('recipients.hint')}>
                <textarea
                  style={styles.textarea}
                  value={draft.to}
                  placeholder={t('recipients.placeholder')}
                  spellCheck={false}
                  onChange={(event) => { update({ to: event.target.value }) }}
                />
              </Field>
              <Field label={t('recipients.cc')}>
                <textarea
                  style={styles.textarea}
                  value={draft.cc}
                  placeholder={t('recipients.placeholder')}
                  spellCheck={false}
                  onChange={(event) => { update({ cc: event.target.value }) }}
                />
              </Field>
            </section>

            <div style={styles.actions}>
              <Button variant="primary" onClick={submit} disabled={save.status === 'saving'}>
                {save.status === 'saving' ? t('action.saving') : t('action.save')}
              </Button>
              <Button variant="outline" onClick={sendTest} disabled={test.status === 'sending'}>
                {test.status === 'sending' ? t('action.testing') : t('action.test')}
              </Button>
            </div>

            <div style={styles.status} role="status" aria-live="polite">
              {save.status === 'saved' && <span style={styles.ok}>{t('status.saved')}</span>}
              {save.status === 'failed' && <span style={styles.bad}>{save.message}</span>}
              {test.status === 'ok' && <span style={styles.ok}>{test.message}</span>}
              {test.status === 'failed' && <span style={styles.bad}>{test.message}</span>}
            </div>
          </>
        )}

        <p style={styles.footer}>{t('footer.password')}</p>
      </div>
    </section>
  )
}

/**
 * 一行带标签的表单控件；`<label>` 包住控件，点击标签即聚焦。
 * @param props - 标签、可选的说明与控件本身。
 * @returns 该行。
 */
function Field(props: { label: string; hint?: string; children: ReactNode }): ReactNode {
  return (
    <label style={styles.field}>
      <span style={styles.label}>{props.label}</span>
      {props.children}
      {props.hint === undefined ? null : <span style={styles.hint}>{props.hint}</span>}
    </label>
  )
}

/**
 * 把配置视图折成表单草稿；密码永不回填。
 * @param view - host 返回的配置视图。
 * @returns 表单草稿。
 */
function draftOf(view: ConfigView): Draft {
  return {
    host: view.smtp.host,
    port: String(view.smtp.port),
    secure: view.smtp.secure,
    user: view.smtp.user,
    pass: '',
    to: view.to.join('\n'),
    cc: view.cc.join('\n'),
  }
}

/**
 * 把多行文本切成地址列表。
 * @param text - 一行一个地址的文本。
 * @returns 去掉空行与首尾空白的地址。
 */
function splitAddresses(text: string): readonly string[] {
  return text.split(/\r?\n/).map((line) => line.trim()).filter((line) => line !== '')
}

/**
 * 取失败原因的文字。
 * @param error - catch 到的值。
 * @returns Error 的 message，否则 `String`。
 */
function reasonOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/**
 * 读响应体；不是 JSON 时返回 `undefined`。
 * @param response - 待读的响应。
 * @returns 解析后的 JSON，或 `undefined`。
 */
async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json()
  } catch {
    // 空回包或非 JSON 错误页：调用方按状态码与空体处理，不需要另一条错误通道。
    return undefined
  }
}

/**
 * 从失败响应里挑一句可展示的话：结构化字段问题优先，其次是 host 的人话，最后退回状态码。
 * @param t - 本命名空间的翻译函数。
 * @param status - HTTP 状态码。
 * @param payload - 已解析的响应体。
 * @returns 失败原因。
 */
function failureReason(t: TranslateNS<'notifier'>, status: number, payload: unknown): string {
  const body = errorBodyOf(payload)
  if (body !== undefined) {
    if (body.reason !== undefined) return problemText(t, body.reason, body.field ?? '')
    if (body.error !== '') return body.error
  }
  return t('error.http', { status })
}

/**
 * 把字段问题翻成一句话；`field` 是 `smtp.host`、`to[0]` 这类标识，原样露出。
 * @param t - 本命名空间的翻译函数。
 * @param reason - 问题类型。
 * @param field - 出问题的字段路径。
 * @returns 该问题的一句话。
 */
function problemText(t: TranslateNS<'notifier'>, reason: ConfigProblemReason, field: string): string {
  switch (reason) {
    case 'empty':
      return t('error.empty', { field })
    case 'not-integer':
      return t('error.notInteger', { field })
    case 'out-of-range':
      return t('error.outOfRange', { field })
    case 'no-recipients':
      return t('error.noRecipients')
    case 'not-email':
      return t('error.notEmail', { field })
  }
}

/**
 * 校验错误响应；不是 `{ error: string }` 形状时返回 `undefined`。
 * @param value - 响应体。
 * @returns 错误体，或 `undefined`。
 */
function errorBodyOf(value: unknown): ErrorBody | undefined {
  if (!isRecord(value) || typeof value.error !== 'string') return undefined
  const field = typeof value.field === 'string' ? value.field : undefined
  const reason = problemReasonOf(value.reason)
  return {
    error: value.error,
    ...(field === undefined ? {} : { field }),
    ...(reason === undefined ? {} : { reason }),
  }
}

/**
 * 判断是不是 {@link ConfigProblemReason}。
 * @param value - 响应体里的 `reason`。
 * @returns 是已知原因时 `true`。
 */
function problemReasonOf(value: unknown): ConfigProblemReason | undefined {
  switch (value) {
    case 'empty':
    case 'not-integer':
    case 'out-of-range':
    case 'no-recipients':
    case 'not-email':
      return value
    default:
      return undefined
  }
}

/**
 * 校验配置视图。响应是网络边界，字段类型不对就抛错。
 * @param value - 响应体。
 * @returns 校验过的配置视图。
 */
function parseConfigView(value: unknown): ConfigView {
  if (!isRecord(value) || !isRecord(value.smtp)) throw new Error('notifier: the config response has no smtp object')
  const { host, port, secure, user, hasPassword } = value.smtp
  if (typeof host !== 'string' || typeof port !== 'number' || typeof secure !== 'boolean'
    || typeof user !== 'string' || typeof hasPassword !== 'boolean') {
    throw new Error('notifier: the config response has malformed smtp fields')
  }
  return {
    smtp: { host, port, secure, user, hasPassword },
    to: addressListOf(value.to),
    cc: addressListOf(value.cc),
  }
}

/**
 * 校验测试发信回执。
 * @param value - 响应体。
 * @returns 校验过的回执。
 */
function parseTestMail(value: unknown): TestMailResponse {
  if (!isRecord(value) || typeof value.messageId !== 'string') {
    throw new Error('notifier: the test response has no messageId')
  }
  return {
    messageId: value.messageId,
    accepted: addressListOf(value.accepted),
    rejected: addressListOf(value.rejected),
  }
}

/**
 * 校验字符串数组字段。
 * @param value - 响应体里的列表。
 * @returns 同一批字符串。
 */
function addressListOf(value: unknown): readonly string[] {
  if (!Array.isArray(value)) throw new Error('notifier: expected an array of addresses')
  const addresses: string[] = []
  for (const item of value) {
    if (typeof item !== 'string') throw new Error('notifier: expected an array of addresses')
    addresses.push(item)
  }
  return addresses
}

/**
 * 检查一个值是不是普通对象。
 * @param value - 待检查的值。
 * @returns 是普通对象时 `true`。
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
