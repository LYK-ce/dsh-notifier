# dsh-notifier —— 让 agent 给你发邮件

DeepSeek Harness（dsh）的仓库外插件：agent 用 `email_send` 工具把邮件发给**用户在插件设置页里预先配置的收件人**。
收件人（`to` / `cc`）只有配置一个来源，工具参数里没有收件人字段，所以模型结构上无法把邮件发到别处。

插件同时是两半：

- **host 半边**（`host/`）：注册 `email_send` 工具与两条 exact Fetch 路由（`config` 的 GET/POST 与 `test` 的 POST），
  读写 `$DSH_HOME/notifier/config.json`，用 nodemailer 发信。
- **浏览器半边**（`client/`）：在**全局设置**里加一个「邮件通知」栏目，内容是设置页（SMTP 参数、收件人、保存、发送测试邮件）。

## 要求

- 一份 dsh `0.3.0-rc.2` 版本线的 checkout，或同版本的 `@deepseek-ai/dsh` 安装
- Node `^24.22.3 || >=26.13.1`、pnpm

## 安装

本包同时声明了 `dsh.bundle.patch`（指向 `notifier.cordis.yml`）与 `dsh.client`，所以它是一份**能直接装进 profile 的 bundle**：装完之后 dsh 自己按这份 overlay 接上 host 半边与浏览器半边，不需要手写 `--patch`。

用 GUI 的插件管理器装，或者走同一条路的命令行：

```sh
dsh plugin --profile <profile> add <spec>
```

| spec | 例 | 说明 |
|---|---|---|
| 本地路径 | `C:\src\dsh-notifier`、`/src/dsh-notifier`、`file:C:\src\dsh-notifier` | 开发时就地用。GUI 里必须填**绝对路径**；CLI 会把相对路径按调用方的当前目录锚成绝对路径 |
| git / npm | `github:<owner>/dsh-notifier`、`dsh-notifier` | 产物随包走：`lib/client.js` 已进版本库，安装路径上不跑任何构建。**但这类装法把包实体放进 `node_modules`，host 半边会起不来**，原因见「已知限制」第一条 |

> `dsh.client` 一旦声明，`@deepseek-ai/dsh-client-modules` 会在启动时读取 `exports["./client"]` 指向的文件；
> 缺了它整个 `dsh web` 起不来。所以 `lib/client.js` 进版本库（`.gitignore` 用 `lib/*` + `!lib/client.js` 白名单放行），
> 改了 `client/` 下的源码必须 `pnpm run build` 并把产物一起提交。

### 开发：源码启动 + `--patch`

在 checkout 里让源码启动的 dsh 直接吃这份 overlay（host 半边由 tsx 直接跑 `.ts` 源码）：

```powershell
pnpm dsh web --patch <本仓库路径>\notifier.cordis.yml --port 8081 --no-open
```

> **`--patch` 必须写在应用自己的 flag 之前。** dsh 启动器只解析自己的 flag，遇到第一个不认识的 token
> （例如 `--port`）就把后面全部原样交给 web 应用，写在后面会被当成未知选项。
> （`dsh web --patch X --port 8081 --no-open` ✅；`dsh web --port 8081 --patch X` ❌。）

打开 `http://127.0.0.1:8081`，设置弹窗（左下角「设置」）里会多出「邮件通知」栏目（`settings.section`，`order: 30`），点开就是设置页。

挂载只有 `notifier.cordis.yml` 里那一行：行名写相对路径 `./host/index.ts`，app-boot 会把它锚成该文件所在目录的
`file://` URL；`@deepseek-ai/dsh-client-modules` 按**行名**找到最近的 `package.json`（同目录那份），读它的
`dsh.client` 与 `exports["./client"]`，把 `lib/client.js` 作为动态客户端 bundle serve 出去——一条行就够。

### host 半边由谁跑

| dsh | 加载 `host/index.ts` 的机制 |
|---|---|
| 源码启动（`pnpm dsh …`） | tsx 的 ESM hook（`node --import tsx/esm`） |
| 安装版 | Node 内建类型剥离，安装里没有 tsx；Node ≥22.18 / 24 默认开启 |

`NODE_OPTIONS=--no-experimental-strip-types` 会让安装版加载失败（`ERR_UNKNOWN_FILE_EXTENSION`）。
类型剥离不覆盖 `node_modules` 里的文件（`ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING`），所以安装形态必须是
「包实体留在 `node_modules` 之外」的链接安装，例如本地路径或 `file:` 目录。

## 配置

设置页写的文件是 **`$DSH_HOME/notifier/config.json`**（用 `resolveDshHome()` 定位；测试可用 `Config.dataDir` 覆盖）。
落盘是"临时文件 + rename"的原子写，POSIX 上创建时就收到 `0o600`。

| 字段 | 类型 | 说明 |
|---|---|---|
| `smtp.host` | string | SMTP 服务器，必填 |
| `smtp.port` | number | 1–65535，默认 587 |
| `smtp.secure` | boolean | `true` 走隐式 TLS（465）；STARTTLS 填 `false` |
| `smtp.user` | string | 登录名；留空表示中继不需要认证 |
| `smtp.pass` | string | 密码；**只落盘，不返回** |
| `to` | string[] | 收件人，至少一个，每行一个 |
| `cc` | string[] | 抄送，可空，每行一个 |

密码语义：

- `GET /api/notifier.config` 的响应里没有 `pass`，只有 `hasPassword: boolean`。
- `POST /api/notifier.config` 里 `pass` **缺失或空串都表示沿用旧密码**——页面不回显密码，留空提交不能把已存密码清掉；
  要清空只能删配置文件。
- 设置页的密码输入框用占位提示区分「已保存；留空则不修改」与「尚未设置」。

路由（host 侧用 `ctx.connection.fetch.register` 注册，页面用普通 `fetch('/api/notifier.*')`）：

| 路由 | 方法 | 作用 |
|---|---|---|
| `/api/notifier.config` | GET | 返回配置视图（无密码） |
| `/api/notifier.config` | POST | 保存并返回保存后的视图；语义错误 400 带 `field` / `reason` |
| `/api/notifier.test` | POST | 用**已保存**的配置发一封固定内容的测试邮件，回执含 `messageId` / `accepted` / `rejected` |

测试邮件的主题与正文由 host 写死（正文带时间戳），页面不参与内容组装。

## `email_send` 工具

参数只有三个，**没有收件人字段**：

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `subject` | string | 是 | 主题 |
| `text` | string | 是 | 纯文本正文 |
| `attachments` | string[] | 否 | 附件路径；相对路径按会话工作目录解析，绝对路径也必须在工作目录内 |

返回：

```json
{ "messageId": "<server id or empty>", "accepted": ["a@example.com"], "rejected": [], "attachments": [{ "name": "report.pdf", "bytes": 12345 }] }
```

附件规则（不满足就**整封不发**，绝不发一封少附件的邮件）：

- 相对路径按 `ctx.workingDirectory.get(session)` 解析；`realpath` 之后必须仍在工作目录里，越界（含符号链接指到外面）拒绝。
- 绝对路径同样要求落在工作目录内，工作目录之外的绝对路径拒绝。
- 文件不存在、是目录、不是普通文件，都在错误里点名该路径。
- 单封附件总大小上限 **20 MB**；先用 `stat` 判大小，超大文件不会被读进内存。

配置不全时工具直接抛错，消息形如 `notifier is not configured: missing smtp.host`（一次列出所有缺项）。

## 目录

```
package.json            dsh.bundle.patch + dsh.client 声明 + exports["./client"]，bundle id 必须等于包名
notifier.cordis.yml     overlay：只插一条 host 行，行名是相对路径
shared/protocol.ts      前后端共用的路由常量与 wire 类型
host/index.ts           插件入口：注册路由与工具
host/config-store.ts    配置读写、合并、校验（原子落盘）
host/routes.ts          exact Fetch 路由（config / test 两个 path）
host/mailer.ts          nodemailer 封装，transport 可注入
host/attachments.ts     附件路径解析与越界校验
host/tool.ts            email_send 工具定义
client/index.tsx        设置栏目注册（settings.section）
client/page.tsx         设置页（只用内联 style）
client/locale.ts        zh / en 文案字典
build/build-client.mjs  esbuild → lib/client.js（模块表 CJS 协议）
tests/                  node:test 单测
lib/client.js           构建产物，启动前必须存在，已进版本库
probe-host-import.mjs   探针：tsx 能否导入 host 入口
```

## 开发与验证

```sh
pnpm install
pnpm run verify      # = typecheck && build && test
```

| 命令 | 作用 |
|---|---|
| `pnpm run typecheck` | host / client 两个 program 各自 `tsc --noEmit` |
| `pnpm run build` | esbuild 打 `lib/client.js`（改了 `client/` 必须重跑，没有 HMR） |
| `pnpm run test` | `node --import tsx/esm --test --test-isolation=none "tests/*.spec.ts"` |
| `node --import tsx/esm probe-host-import.mjs` | 确认 tsx 能解析 host 半边的包名导入 |

`pnpm run verify` 里 **build 排在 test 前面**：`tests/manifest.spec.ts` 检查的是构建产物
（`lib/client.js` 的模块表 id、它 require 的基线模块、overlay 行与包字段三者是否自洽），不是源码。

## 版本对齐

- **peerDependencies 用范围**：`@deepseek-ai/cordis` 是 `^4.2.0`，其余 dsh 包是 `^0.3.0-rc.2`。
  profile 装着 dsh 的 installation，插件不该把 dsh 自己的包再装一份；范围让同一版本线的补丁版都放行。
- **engines.dsh 声明兼容范围**：`^0.3.0-rc.2`，装进 profile 时 dsh 用它决定是否接受这个包。
- **devDependencies 钉精确 `0.3.0-rc.2`**：只服务类型检查，跟随编译时所依据的类型。
- **`nodemailer` 在 `dependencies`**：host 运行时真的会 import 它。
- 客户端那一长串 `@deepseek-ai/dsh-client-*` 只在 `devDependencies`：dsh 的客户端能力靠 TypeScript 声明合并
  挂在 `Context` 上（`ctx.slots`、`ctx.locale` 等），运行时不进 profile。**用到哪个服务的类型，就把哪个包显式写进
  devDependencies**（`skipLibCheck` 会把解析不到的 import 静默掉，少一个包的表现是"某个 `ctx.xxx` 突然不存在"）。

## 已知限制

- **以 npm / git 形式安装时 host 半边起不来。** `host/index.ts` 是 `.ts` 源码（本包刻意不做 host 构建）；安装版的 dsh 用
  Node 内建类型剥离加载它，而 Node 拒绝 `node_modules` 里的 `.ts`
  （`ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING`）。本地路径 / `file:` 目录安装得到的是指向源码目录的链接，
  `realpath` 不在 `node_modules` 内，能正常跑；要发布到 registry 或 git，得先把 host 半边产出 `.js`。
- **密码是本地 JSON 里的明文。** `$DSH_HOME/notifier/config.json` 不加密、不进系统钥匙串；`0o600` 只挡住同机其他用户
  （Windows 没有 POSIX 权限位，这一步被跳过）。要更强的保护只能自己改用凭据服务，本插件没做。
- **附件只能取会话工作目录里的文件。** `realpath` 之后仍在工作目录内才放行，越界、缺失、是目录都拒绝；单封总大小
  **20 MB**，超限整封不发。
- **收件人不能按次指定。** 这是产品决定而不是缺口：`email_send` 的参数里没有 `to` / `cc`，模型无法把邮件发到配置以外的人。
- **只有纯文本正文。** 没有 HTML、模板、签名；测试邮件内容也由 host 写死。
- **"发送测试邮件"用的是已保存的配置**，不是页面上还没保存的编辑内容。
- **host 半边的改动要重启 `dsh` 才生效**：工具与路由在启动时注册，没有热重载；浏览器半边（`lib/client.js`）会随 bundle 更新。
- **不用 CSS Modules。** 自建打包不带 dsh 仓库的样式注入，设置页只用内联 style 与 `--dsw-*` 令牌。
- **工具注册在 host 平面**：所有 preset（含 `minimal`）的模型工具目录里都会出现 `email_send`。
- **路由只做结构校验**：只要通过 `/api` 的浏览器信任围栏就能读写本机配置；本地单用户场景可接受，多用户部署则不行。
