/**
 * 设置页的文案字典。
 *
 * 键集的事实来源是 {@link zh}；{@link en} 用 `satisfies Record<NotifierKey, string>`
 * 校验，少一个或多一个键都是编译错误。`{name}` 是 locale 服务的占位符语法。
 */

/** 本插件的文案命名空间。 */
export const NS = 'notifier'

/** 简体中文字典。 */
export const zh = {
  'panel': '邮件通知',
  'page.title': '邮件通知设置',
  'page.description': '配置发信用的 SMTP 服务器与固定收件人。agent 只能决定主题、正文和附件，不能指定收件人。',

  'section.smtp': 'SMTP 服务器',
  'section.recipients': '收件人',

  'smtp.host': '服务器',
  'smtp.host.placeholder': 'smtp.example.com',
  'smtp.port': '端口',
  'smtp.port.placeholder': '587',
  'smtp.secure': '隐式 TLS（SSL）',
  'smtp.user': '用户名',
  'smtp.user.placeholder': 'bot@example.com',
  'smtp.pass': '密码',
  'smtp.pass.saved': '已保存；留空则不修改',
  'smtp.pass.empty': '尚未设置',

  'recipients.to': '收件人',
  'recipients.cc': '抄送',
  'recipients.placeholder': '每行一个邮箱地址',
  'recipients.hint': '每行一个地址。这里保存的地址是唯一来源，agent 无法指定。',

  'action.save': '保存',
  'action.saving': '保存中…',
  'action.test': '发送测试邮件',
  'action.testing': '发送中…',
  'action.reload': '重新加载',

  'status.loading': '加载中…',
  'status.saved': '已保存。',
  'status.loadFailed': '加载配置失败：{reason}',
  'status.saveFailed': '保存失败：{reason}',
  'status.testSent': '测试邮件已发送：{accepted} 个地址被接收，{rejected} 个被拒收。',
  'status.testSentPlain': '测试邮件已发送。',
  'status.testFailed': '发送测试邮件失败：{reason}',

  'error.empty': '{field} 不能为空。',
  'error.notInteger': '{field} 必须是整数。',
  'error.outOfRange': '{field} 必须在 1–65535 之间。',
  'error.noRecipients': '至少填写一个收件人。',
  'error.notEmail': '{field} 不是有效的邮箱地址。',
  'error.http': '请求失败（HTTP {status}）。',
  'error.request': '请求失败：{reason}',

  'footer.password': '密码只保存在本机的配置文件里：页面不会回显，也不会随接口返回。',
} satisfies Record<string, string>

/** 本命名空间的键集。 */
export type NotifierKey = keyof typeof zh

/** 英文字典，按 zh 的键集校验完整性。 */
export const en = {
  'panel': 'Notifier',
  'page.title': 'Email notifier settings',
  'page.description': 'Configure the SMTP server and the fixed recipients. The agent chooses only the subject, '
    + 'the body, and the attachments; it cannot choose recipients.',

  'section.smtp': 'SMTP server',
  'section.recipients': 'Recipients',

  'smtp.host': 'Server',
  'smtp.host.placeholder': 'smtp.example.com',
  'smtp.port': 'Port',
  'smtp.port.placeholder': '587',
  'smtp.secure': 'Implicit TLS (SSL)',
  'smtp.user': 'User name',
  'smtp.user.placeholder': 'bot@example.com',
  'smtp.pass': 'Password',
  'smtp.pass.saved': 'Saved; leave empty to keep it',
  'smtp.pass.empty': 'Not set yet',

  'recipients.to': 'To',
  'recipients.cc': 'Cc',
  'recipients.placeholder': 'One email address per line',
  'recipients.hint': 'One address per line. These addresses are the only source; the agent cannot choose them.',

  'action.save': 'Save',
  'action.saving': 'Saving…',
  'action.test': 'Send test email',
  'action.testing': 'Sending…',
  'action.reload': 'Reload',

  'status.loading': 'Loading…',
  'status.saved': 'Saved.',
  'status.loadFailed': 'Could not load the configuration: {reason}',
  'status.saveFailed': 'Could not save: {reason}',
  'status.testSent': 'Test email sent: {accepted} address(es) accepted, {rejected} rejected.',
  'status.testSentPlain': 'Test email sent.',
  'status.testFailed': 'Could not send the test email: {reason}',

  'error.empty': '{field} is required.',
  'error.notInteger': '{field} must be an integer.',
  'error.outOfRange': '{field} must be between 1 and 65535.',
  'error.noRecipients': 'Add at least one recipient.',
  'error.notEmail': '{field} is not a valid email address.',
  'error.http': 'The request failed (HTTP {status}).',
  'error.request': 'The request failed: {reason}',

  'footer.password': 'The password stays in the local configuration file: it is never echoed here and never returned '
    + 'by the routes.',
} satisfies Record<NotifierKey, string>
