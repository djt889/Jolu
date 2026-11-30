<div align="center">

# Jolu

**把 AI 编程工具管在一处。**

额度与会话常驻桌面灵动岛 · 每日福利一键与自动签到 · 额度用完自动等待、恢复后续跑 · 一个本机地址接入所有模型与 MCP 工具

[![Release](https://img.shields.io/github/v/release/meilule/Jolu?label=release&logo=github)](https://github.com/meilule/Jolu/releases/latest)
![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-blue)

[下载安装](https://github.com/meilule/Jolu/releases/latest) · [反馈问题](https://github.com/meilule/Jolu/issues)

简体中文 | [English](./README.en.md)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/assets/readme/island-collapsed-dark.png" />
  <img src="./docs/assets/readme/island-collapsed.png" alt="Jolu 桌面灵动岛" width="448" />
</picture>

</div>

> 文中的界面图片来自脱敏静态快照（`pnpm snapshot`）自动截取，图中的账号、项目和数值均为示例数据，不包含任何真实凭证或本机隐私。实际数据取决于本机留存记录、连接授权和服务商返回结果。

## 核心亮点

### 灵动岛：额度和会话常驻桌面

不用切窗口、不用开网页，屏幕上方的灵动岛随时告诉你：当前账号还剩多少额度、什么时候重置、有几个会话正在跑、这一轮又用了多少 Token，以及当前请求是否接近上下文上限。

| 经典卡片 · 收缩态 | 经典卡片 · 展开态 |
| --- | --- |
| <picture><source media="(prefers-color-scheme: dark)" srcset="./docs/assets/readme/island-collapsed-dark.png" /><img src="./docs/assets/readme/island-collapsed.png" alt="经典灵动岛收缩态" /></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="./docs/assets/readme/island-expanded-dark.png" /><img src="./docs/assets/readme/island-expanded.png" alt="经典灵动岛展开态" /></picture> |
| 5 小时 / 7 天额度、重置倒计时与会话增量 | 订阅额度、智能跟随切换、运行中会话与本地今日 Token |

- **双击**展开或收起；**拖向屏幕边缘**自动吸附停靠，不挡视线。
- **智能跟随活跃 Agent 与账号**：本体灵动岛可自动跟随正在写入的工具与本机切换的账号，多工具并发时锁定主胶囊并弹出分离气泡一键切换，遇到未收录 Key 时隐藏旧额度避免误导。
- 最多开启 **8 个分身**，每个分身显示不同的账号或工具，多账号额度一眼看全；同分组分身还可展示流量去向。
- **后台等待确认提醒（Claude Hooks / Codex Notify）**：默认关闭，开启后在后台终端等待权限确认时以琥珀色置顶提醒，关闭或卸载时零残留还原。
- **右键菜单**可切换连接、调整显示位置、置顶、免打扰，以及开启或销毁分身；至少保留一个灵动岛。
- 系统托盘图标右下角的圆点同步显示额度状态：绿色正常、黄色接近上限、红色已耗尽、灰色未知。左键单击托盘图标打开主窗口；关闭主窗口后，灵动岛、后台采集和自动化调度继续运行，完全退出请使用托盘菜单。

<img src="./docs/assets/readme/context-menu.png" alt="灵动岛右键菜单" width="268" />

#### 胶囊样式：实体硬件表面与动态小机器人

在 **灵动岛** 页把样式切成 **胶囊**（设置项 `island_style`，默认仍是经典卡片）。两种样式读同一份数据，胶囊版采用统一深色实体硬件表面（`#0B0E0D`）与 SVG 连续轮廓，在浅色与深色桌面上都保持清晰利落的边界，没有多余窗口边框。

| 胶囊态 + 液体分离气泡 | 展开卡片 |
| --- | --- |
| <picture><source media="(prefers-color-scheme: dark)" srcset="./docs/assets/readme/island-capsule-dark.png" /><img src="./docs/assets/readme/island-capsule.png" alt="胶囊灵动岛：双额度环、小机器人、上下文提醒与右侧并发会话气泡" width="280" /></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="./docs/assets/readme/island-capsule-expanded-dark.png" /><img src="./docs/assets/readme/island-capsule-expanded.png" alt="胶囊灵动岛展开卡片：额度双环、运行中会话、今日按来源与模型入口状态" width="320" /></picture> |
| 额度双环套在 bot 外圈；多会话并行或等额度时弹出液体分离气泡 | 双击展开，集中查看双环额度、会话明细、今日按来源、已接线工具与今日回顾 |

- **实时路由与上下文提醒**：可在胶囊内直接展示请求流向（工具 → 分组 → 来源）、上游改道或失败提示、多工具并发图标叠放，以及上下文逼近上限提醒（如「上下文 84% · 建议压缩」）。
- **表情、视线与互动**：左侧小机器人按状态切换表情与道具小剧场，视线随鼠标与主窗口方位移动；**长按小机器人**可呼出快捷动作轮盘，展开卡片底部提供 **今日回顾** 成就卡入口。
- **展开与贴边**：双击展开、Esc 或点卡片外收回，**展开态同样可直接拖动**；左右贴边自动收成迷你贴边形态，悬停探出完整胶囊，上下贴边默认保持完整胶囊（可在灵动岛页调整）。

### 一键签到与自动签到：每日福利一次领取

![一键签到](./docs/assets/readme/panel-checkin.png)

- **竖版礼券与圆章落印**：覆盖 WorkBuddy（国内 / 国际）、Qoder（国内 / 国际）、Trae（国内 / 国际）以及 **ZCode 礼包领取**，按「全部 / 待签 / 已盖章 / 自动签」快速筛选，每张卡片展示今日奖励、本周 / 本月进度与账号状态。
- **自动签到**：支持顶部总开关与按账号独立启停，按 `00:05` / `10:05` 分档自动巡检领取；遇到登录过期自动暂停该账号并给出恢复入口。
- **一键盖章与逐个重试**：点击 **一键盖章** 依次领取全部可签账号；部分失败可单独重试，同一账号不会重复领取。
- **多账号与隐私保护**：支持同一平台添加多个独立账号与 **批量管理** 删除；点击顶部眼睛图标可一键隐藏账号，方便截图分享。
- **能力边界**：WorkBuddy 国内版、Qoder 国内 / 国际版、Trae 国内版支持每日签到；ZCode 为客户端活动额度礼包（有可领批次时一键前往客户端领取，不冒充每日签到）；WorkBuddy AI 完成有效任务后自动结算，Trae 国际版官方暂未开放每日签到。

### 额度用完不中断：恢复后自动续跑

![自动化：等待额度并在恢复后续跑](./docs/assets/readme/automation-wait.png)

把任务交给 Claude Code 或 Codex，额度耗尽也不会白跑：

- **执行中额度耗尽**：保留已完成的文件修改和会话进度，任务进入「等待额度」，界面显示预计恢复时间和下次检查时间。
- **额度恢复后**：自动重新检查 5 小时与周额度，确认可用后在**原会话**里继续执行，不会从头重跑；无法安全续跑时标记为需要手动继续。
- **启动方式**：立即执行、定时执行（单次 / 每天 / 每周），或直接设为「额度恢复后执行」，把重活排到额度刷新的那一刻。
- **同账号排队与侧栏排期**：主列表右侧直接呈现等待额度环与「接下来」排期；同一账号的任务按队列依次执行，运行记录分开统计执行耗时与等待时长。

![自动化任务列表](./docs/assets/readme/panel-automation.png)

- 新建任务时选择执行工具、账号、模型、项目目录、已启用的 Skills 和执行会话，也可以从会话线程一键带入会话和项目。
- 执行账号必须是原工具当前登录的账号，Jolu 不会替你切换登录；执行前与续跑前会复查 Skills 与登录账号，文件修改权限沿用工具自身的配置。
- 本地任务需要 Jolu 在后台运行；休眠与关机期间停止调度，错过的定时触发标为「已错过」，由你决定是否补跑。

## 目录

- [核心亮点](#核心亮点)
- [功能全景](#功能全景)
- [平台与额度支持](#平台与额度支持)
- [下载与安装](#下载与安装)
- [首次使用](#首次使用)
- [各模块怎么用](#各模块怎么用)
- [读懂统计数据](#读懂统计数据)
- [更新与数据保留](#更新与数据保留)
- [隐私与本地存储](#隐私与本地存储)
- [常见问题](#常见问题)
- [开发与构建](#开发与构建)
- [反馈与许可证](#反馈与许可证)
- [Community 社区](#community-社区)
- [Star History](#star-history)

## 功能全景

全新主窗口将 10 个核心模块统一收口，侧栏底部常驻实时灵动岛摘要卡，不切页也能看到当前主账号剩余额度。

| 模块 | 可以做什么 |
| --- | --- |
| 灵动岛 | 常驻桌面查看额度、重置时间、会话增量与实时路由流向；支持经典卡片 / R2 胶囊双样式、智能跟随、贴边停靠、最多 8 个分身、快捷轮盘与后台等待确认提醒 |
| 供应商 | 接入订阅账号、API Key 与本机已登录工具；覆盖 Claude、Codex、Gemini、Grok、OpenCode、ZCode、Qoder、WorkBuddy、Trae、Ollama、Croli 与自定义供应商 |
| 一键签到 | 礼券卡片展示 WorkBuddy、Qoder、Trae 每日福利与 ZCode 额度礼包；支持一键盖章、分档自动签到、单账号重试与隐私隐藏 |
| 用量统计 | 概览、用量分析、调用明细三个视图；支持本机记录 / 网关流水多口径筛选、USD / CNY 切换、预算与未收录模型补价、CSV 导出 |
| 会话线程 | 按项目浏览多工具本机会话，搜索标题、会话 ID 或正文；只读查看消息与工具调用，支持增量压缩导出交接 Markdown，一键在原工具继续 |
| 自动化 | 让 Claude Code / Codex 立即、定时或额度恢复后执行任务；额度耗尽保留进度，恢复后自动续跑并支持同账号排队与 Skills 复查 |
| 扩展与工具 | 统一管理 **Skills** 与 **MCP 工具**：跨工具扫描、编辑、Git 导入与写前备份；MCP 跨 8 家 Agent 同步、单工具级屏蔽与网关汇聚（MCP Router） |
| Agent | 自动探测本机 AI 工具与版本，**14 个内置工具**一键接入模型路由 + 自定义工具接线；接入前预览配置改动，断开时逐键还原 |
| 模型路由 | 一个本机地址整合所有官方订阅、官方 Key 与第三方 Key；可视化改端口、运行概览、会话上下文拆分、路由流水、厂商模型池自动轮替、路由分组、对外访问与中间件 |
| 设置 | 常规、外观、网络与代理、**独立隐私脱敏页**、数据与存储（含运维、共享指令与子代理、WSL 接入、成本调优建议）、通知、关于与更新 |

![Jolu 主窗口 · 用量统计](./docs/assets/readme/panel-usage.png)

本地统计与在线额度是两条独立链路：**有本机会话不代表能查询账号额度；有账号额度也不代表本机留存了会话记录。**

## 平台与额度支持

### AI 工具平台

| 平台 | 已接入的主要能力 | 使用边界 |
| --- | --- | --- |
| Claude Code | 本机会话与消息、Token 与费用估算、官方订阅及支持网关额度、原工具续聊、自动化、Skills / MCP 管理、一键接入模型路由 | 额度需要有效授权；经本地代理 / 网关的 API Key 连接可按连接归账 |
| Codex | 本机会话与消息、Token 与费用估算、官方订阅及支持网关额度（含实时拉取上游模型清单）、原工具续聊、自动化、Skills / MCP 管理、一键接入模型路由 | 未经本地代理的本机用量按平台合并；保留 ChatGPT 登录用第三方模型时由 Jolu 代办远程压缩 |
| Gemini CLI | 本机会话与 Token 增量（含思考、工具 Token）、官方登录 / 独立浏览器授权额度查询、按价目费用估算、Skills / MCP 管理、一键接入模型路由 | API Key 不提供额度与余额；费用为按标价估算 |
| Grok | 本机 OAuth 或浏览器设备授权查询 SuperGrok 订阅与积分、API 连接与模型路由适配 | 未接入本机会话统计；API 预付余额需独立管理授权 |
| OpenCode | 本机用量采集（JSON / SQLite V1/V2）、订阅与 API 连接、Skills / MCP 管理、一键接入模型路由 | OpenAI 订阅可读取原工具登录或独立授权，不改写原工具登录 |
| ZCode | 本机用量记录与状态、BigModel Coding Plan Key / 账号查询、活动额度礼包领取、Skills / MCP 管理、一键接入模型路由 | 团队及 Start Plan 依服务权限 |
| Qoder / Qoder CN | 国内版与国际版分别读取登录与独立授权查询额度 / 积分、本机记录、每日签到、Skills / MCP 管理、一键接入模型路由 | 查询额度不发送模型请求；统一网关启用该订阅后才转发 |
| WorkBuddy | 国内版与国际版本机用量、缓存与积分查询、国内版每日签到、只读 Skills 扫描、MCP 管理、一键接入模型路由 | 已消耗积分不等于剩余积分；WorkBuddy AI 自动结算奖励 |
| Trae | 国内版与国际版登录 / 独立授权查询额度、国内版每日签到、Skills 扫描 | 不支持本机会话统计；企业私有域名不支持 |
| Ollama | 读取本机官方登录与 `/api/balance` 额度、Cloud API Key 连接 | 本地模型不产生云端账单 |
| Croli | 独立浏览器 OAuth 登录、本机登录态换取独立网关 Key 或直连网关 API Key，查询积分与今日免费额度 | 积分与今日免费额度需订阅登录（浏览器授权或本机导入）读取；多账号独立隔离 |
| Antigravity CLI | 只读采集本地会话与用量（含首字耗时与响应耗时）、一键接入模型路由 | 不改写原工具数据，不读取凭证 |
| Kimi Code / Pi / DeepSeek Harness / Qwen Code | 只读采集本机会话日志用量与费用估算、一键接入模型路由（Kimi / Pi / DSH / Qwen 均内置接线） | 不读取凭证；部分工具不产生对话正文时明确标注 |

自定义供应商支持显式填写地址、协议与 API Key，并自动按服务地址识别已接入的编程套餐、官方余额与 `sub2api` / `new-api` / `one-api` 网关接口。平台能力以应用内实际提示为准，不能根据图标或套餐名称推断某个平台支持登录、余额、Skills 或自动化。

### 额度服务商

平台表示“使用哪个工具”，服务商表示“由谁提供额度”。例如，在 Claude Code 中使用 Kimi 编程套餐，工具平台仍是 Claude Code。

| 服务商 | 识别方式 | 可显示内容 |
| --- | --- | --- |
| Claude / Codex / Gemini 官方订阅 | 读取对应 CLI 本机登录或独立浏览器授权 | 服务端返回的订阅窗口、模型额度与重置时间 |
| 智谱 GLM / Z.ai | 按服务地址识别国内或国际版 | 个人版套餐窗口使用情况 |
| Kimi | 识别 Coding 服务地址 | 5 小时与周窗口 |
| MiniMax | 识别国内或国际服务地址 | 5 小时窗口，以及接口返回的周窗口 |
| ZenMux | 按支持的服务地址查询 | 额度窗口与接口提供的金额信息 |
| OpenCode Go | 识别 Go 服务地址 | 滚动、周、月窗口 |
| Grok / Ollama / Croli | 读取本机登录态或设备 / 独立授权 | 订阅剩余百分比、余额、积分或今日免费额度 |

火山方舟的套餐额度需要控制面 AccessKey，Jolu 不保存这类高权限凭证，因此显示为「不支持」。具体窗口以账户套餐和接口返回为准；未知、不支持或查询失败会显示相应状态，不应理解为“剩余为零”。

## 下载与安装

在 [GitHub Releases](https://github.com/meilule/Jolu/releases/latest) 下载对应平台的安装包：

| 平台 | 文件 | 说明 |
| --- | --- | --- |
| Windows 10 / 11 x64 | `Windows-x86_64-Setup.exe` | 安装版，支持应用内自动更新 |
| Windows 10 / 11 x64 | `Windows-x86_64-Portable.zip` | 免安装版，解压即用；需要系统已装 WebView2，更新需手动下载新版 |
| macOS（Apple 芯片 / Intel） | `macOS-arm64.dmg` / `macOS-x86_64.dmg` | 没有 Apple 开发者签名，首次打开需在系统设置里手动允许 |
| Linux x86_64 | `Linux-x86_64.AppImage` / `Linux-x86_64.deb` | — |

- Jolu 以 Windows 为主要平台，功能和验收都在 Windows 上完成；macOS 与 Linux 版能构建和安装，但还没有在真机上系统验证，部分读取本机工具数据的功能可能不可用。
- 每个版本拥有独立发行页，历史版本应从对应版本页下载。
- Windows 安装向导可选择安装目录（默认 `%LOCALAPPDATA%\Jolu`，应用内更新会装回原目录），会创建开始菜单入口，并可创建桌面快捷方式；卸载默认保留应用数据，可在卸载确认页勾选「同时删除 Jolu 的全部本地数据」（不可恢复）。

## 首次使用

### 1. 启动应用

启动时先显示手写揭示启动页，本地数据准备好后直接进入主窗口，不设人为等待。灵动岛同时出现在屏幕上方，可拖动或贴边停靠。多次点击快捷方式会唤起已有实例，不会重复运行。

### 2. 准备数据来源

先在需要使用的 AI 工具中完成登录或配置，并实际产生一次会话。Jolu 读取本机已有记录，不会凭空生成使用数据。

### 3. 在「供应商」页连接工具

![供应商：连接 AI 工具](./docs/assets/readme/panel-providers.png)

1. 打开主窗口的 **供应商 → 供应商连接**，可点 **从本机导入** 扫描已登录工具，或在对应卡片上点击连接。
2. 按提示读取本机登录、完成独立浏览器授权，或填写 API Key。
3. 切到 **账号管理** 查看已接入的账号、订阅额度、余额与连接状态。

### 4. 在「灵动岛」页选择样式与连接

![灵动岛设置](./docs/assets/readme/panel-island.png)

在 **连接与分身** 里为灵动岛本体选择连接，或开启 **智能跟随活跃 Agent 与账号** 自动切换，也可以开启最多 8 个分身分别显示不同账号。同一页还能即时切换 **经典卡片** 与 **胶囊** 样式，以及配置实时路由流向、改道提示、后台等待确认提醒与停靠行为。

### 5. 在「用量统计」确认数据生效

在 AI 工具中再完成一次请求，回到 **用量统计 → 概览** 查看今日数据。若没有数据，先检查时间、口径与供应商筛选，再看[常见问题](#常见问题)。

## 各模块怎么用

灵动岛、一键签到和自动化的用法见[核心亮点](#核心亮点)。

### 用量统计：从总量到单次调用

- **概览**：总 Token、调用次数、估算费用（支持 USD / CNY 实时汇率切换）、输入缓存命中率，按 2 小时堆叠的今日趋势（支持切换 Token / 请求 / 费用 / 命中率），前 5 个模型分布、各供应商用量与高消耗会话。
- **预算与价目**：页头一键打开预算与价目设置；遇到未收录的模型可直接点「去补价」补录单价。
- **用量分析**：一年的活跃日历、今日活跃时长和本周 / 本月活跃天数。
- **调用明细**：逐条查看模型、Token、耗时、取消与失败状态，支持区分「本机记录 / 网关流水」多口径筛选，按关键词过滤并导出 CSV。
- 点击趋势图时间段或模型可直接跳到对应的调用明细；点击高消耗会话可直接跳到会话线程。

请求耗时、首字时间、状态码等仅在数据来源提供时展示；缺失字段不代表请求失败。

### 会话线程：翻看、压缩与接续本机会话

![会话线程](./docs/assets/readme/panel-sessions.png)

- 顶部汇总线程数、消耗 Token、缓存命中、输入输出与来源文件数；左侧按项目分组列出会话，支持按供应商、账号、项目、时间筛选，按最近更新或消耗排序。
- 搜索框可查标题、会话 ID 或正文（按 Enter 查询）。
- 右侧只读查看消息记录与工具调用，「会话信息」里有项目目录、模型、Token 与估算费用。
- **在原工具中继续**：检查 Claude Code / Codex 是否安装、项目目录是否可访问后，在新的控制台里续聊原会话。
- **创建自动化**把会话和项目带进新建任务；**压缩会话**支持增量生成交接摘要、对话式修订草稿及导出 Markdown 给下一个工具。

### 扩展与工具：一处管理 Skills 与 MCP 工具

侧栏 **扩展与工具** 合并管理所有工具的 **Skills** 与 **MCP 工具**，通过页头分段一键切换。

#### Skills 管理

![扩展与工具 · Skills](./docs/assets/readme/panel-skills.png)

- 扫描 Claude Code、Codex、Gemini、OpenCode、Qoder、Trae、ZCode 的全局目录和项目目录；WorkBuddy 只读扫描 `.codebuddy/skills`，也可添加自定义只读目录；项目从会话记录自动带出，也可手动添加。
- 查看文件树与 Markdown 预览，新建、编辑、导入 Skill，或复制到另一个工具；支持 HTTPS Git 仓库导入及草稿与磁盘文件的逐行差异。
- Claude Code / Codex 按副本启停，Gemini / OpenCode 按名称规则生效；所有写入、覆盖、移除前均自动备份。

#### MCP 工具与网关汇聚（MCP Router）

![扩展与工具 · MCP 工具](./docs/assets/readme/panel-mcp.png)

- **跨 8 家 Agent 统一分发**：在一处添加、启停与配置 MCP Server，一键同步到 **Claude Code、Codex、Gemini CLI、OpenCode、ZCode、Qoder、Qoder CN、WorkBuddy**；支持全局与项目级作用域，内置免费联网搜索 `jolu-search` 开箱即用。
- **导入与粘贴解析**：支持 **从本机导入**（扫描各工具已有配置并做只读差异预览），或直接粘贴 JSON / TOML 配置片段自动解析。
- **单工具屏蔽与防覆盖**：支持探测每个 MCP Server 暴露的子工具并精细禁用高风险工具（如写表 / 删表）；按内容哈希判断配置归属，被你手动改过的文件标为「有手动改动」并跳过自动覆盖；凭证强制使用环境变量引用，所有写入前自动备份。
- **网关汇聚（MCP Router）**：默认直连；开启后多 Agent 共用 Jolu 管理的同一后台 MCP 进程，改配置、启停与单工具屏蔽秒生效，不再反复改写各工具配置文件；关闭时一键移除汇聚入口并恢复直连配置。

### Agent：把工具一键接到模型路由

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/assets/readme/panel-agents-dark.png" />
  <img src="./docs/assets/readme/panel-agents.png" alt="Agent 页：本机检测到的 AI 工具按卡片排列，右上角开关就是接入与断开" />
</picture>

- 侧栏 **Agent** 按卡片列出本机检测到的 AI 工具及版本号，分「全部 / 已接入 / 可接入」计数，可按名称、路径或模型搜索；卡片右上角开关即时接入与断开，状态胶囊直观反映「配置一致 / 重开后生效 / 配置漂移」。
- **14 个内置工具一键接入**：Claude Code、Codex、Gemini CLI、OpenCode、ZCode、Kimi CLI、DeepSeek Harness、Pi、Pencil、Qoder、Qoder CN、Qwen Code、Antigravity CLI、WorkBuddy。接入前可预览要写的配置改动；Jolu 只写自己管理的字段，断开时按接入前快照逐键还原，你在工具里自己改过的值不会被覆盖。
- **详细页**：Claude Code 可为 opus / sonnet / haiku 等 6 个档位分别指定模型并配置子代理模型；其他工具设默认模型与菜单模型列表。「写入改动」页签列出 Jolu 修改了配置文件的哪几行。
- 检测到但暂无专用接线的工具（如 Cline、Copilot CLI）可点 **添加工具**，按 JSON / TOML / env 填写配置文件路径和键名自行接入。
- **WSL 里的工具**：在 **设置 → 数据与存储** 可将 WSL 发行版里的 Claude Code、Codex、OpenCode 接到模型路由（mirrored 走 127.0.0.1；NAT 在开启局域网共享后走主机地址并签发专用 Key）。
- 部分新接入工具（如 Pencil、Qoder、Crush）及 WSL 接入仍在持续真机核对中。

### 模型路由：一个本机地址，所有账号共用

侧栏 **模型路由** 把官方订阅、官方 Key 和第三方 Key 收进同一个本机地址，各工具按 `<来源>/<模型>` 或 `group/<组合名>` 取用。默认不转发，开启中转后才在本机回环端口监听（端口支持在界面中可视化修改，并内置 Windows 保留端口兜底）；停止中转后工具照旧直连。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/assets/readme/gateway-overview-dark.png" />
  <img src="./docs/assets/readme/gateway-overview.png" alt="模型路由概览：本机路由开关、今日请求与 Token 趋势、默认策略、来源额度、需要关注告警、响应头耗时与活跃会话" />
</picture>

- **概览**：本机监听地址与启停开关、今日请求 / Token 趋势与缓存命中率、默认策略快捷切换、局域网共享与中间件链状态、来源额度环、「需要关注」（上下文接近上限、工具配置漂移、新工具发现）、响应头耗时 P50 / P95 分布与活跃会话表。
- **会话上下文观察**：点击任意活跃会话即可逐项查看该请求的上下文组成——系统提示词、工具定义、Skills、记忆、文件、工具结果、对话——支持「分类堆叠条」与「矩形图」双视图，按上游实测用量比例换算。工具结果只显示脱敏摘要，不保存正文。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/assets/readme/gateway-session-dark.png" />
  <img src="./docs/assets/readme/gateway-session.png" alt="会话观察：请求链路、上下文占用、提示词缓存与按类别拆分的上下文组成" />
</picture>

- **模型池与模型组合**：统一视图同时管理厂商模型池与路由分组——同一厂商的多个账号 / API Key 自动合并并按顺位轮替，遇到限流或额度耗尽自动切换下一把 Key / 账号并显示冷却倒计时；支持实时从上游拉取完整模型清单（包括 Codex 订阅账号）与手动补充模型名，勾选的模型会同步出现在各 Agent 模型菜单里。

![模型路由 · 模型池与模型组合](./docs/assets/readme/gateway-pool.png)

- **路由分组（模型组合）**：用 `group/<名称>` 将不同厂商的模型编成统一入口，支持按顺序、轮转、按用量 / 真实剩余量、智能、按节奏与按意图（先由轻量模型判定任务难易，再分流到主力或轻量档）策略；额度耗尽成员自动排后，单成员可随时暂停。
- **路由流水**：逐条记录时间、调用工具、请求模型、路由决策解释、实际来源、耗时、隐私脱敏命中与结果。
- **对外访问**：局域网共享默认关闭；可给其他设备或工具签发命名客户端 Key，设置过期时间、模型白名单、只读、每日请求数与 Token 上限。
- **中间件**：模型名映射、参数覆盖、追加系统提示词、敏感词拦截、思考标签处理与自定义 JS 钩子，保存前先试跑验证。
- **协议转换**：仅提供 Chat 接口的第三方模型也可直接给 Codex（Responses 协议）与 Claude Code（Anthropic Messages 协议）使用；Codex 保留 ChatGPT 登录使用第三方模型时，远程压缩由 Jolu 代办。
- **失效来源与安全边界**：暂停、授权失效或额度用尽的来源留在列表里并写明原因，请求按原因返回 401 / 429 / 503；默认仅监听本机回环并校验 `Host` / `Origin`；连续失败达阈值自动切回直连，也支持手动 **紧急切回直连**；断开接入不会删除账号、Key 和路由历史。
- Grok、OpenCode、ZCode、Qoder、Trae 与 WorkBuddy 双版均已具备订阅适配，其中 **Qoder 与 Trae 仍待更多真实账号验收**。

### 设置与隐私脱敏

![设置](./docs/assets/readme/panel-settings.png)

设置分为七大分类：**常规**（开机启动、静默启动、默认打开页面、自动刷新）、**外观**（浅色 / 深色 / 跟随系统、界面缩放、列表密度、减少动效）、**网络与代理**（系统 / 代理 / 直连、联网诊断、内置搜索插件）、**隐私脱敏**、**数据与存储**、**通知**（免打扰、余额与任务提醒）与 **关于与更新**（含各平台能力验证状态与依据）。

#### 隐私脱敏（独立分类）

![设置 · 隐私脱敏](./docs/assets/readme/panel-privacy.png)

- 经本机模型路由发往外部厂商的请求在离开本机前自动脱敏，收到回复后再无缝还原；替换映射表仅驻留内存、不落盘，引擎不可用时直接返回 503 拒发，绝不放行明文。
- **脱敏密钥 & 保留密钥格式**：覆盖 API Key、PEM 私钥、JWT / Bearer 令牌、URL 口令与 `.env` 凭证字段；开启「保留密钥格式」后会换成同前缀、同长度、同字符类的假密钥（如 `sk-proj-...`），避免工具或提示词校验报错。
- **个人信息与自定义规则**：支持邮箱、手机号、校验位合法的身份证号与银行卡号，外加 10 项可选子项（SSN、护照号、IBAN、生日、MAC 地址、设备序列号、家目录用户名、SSH 主机、公网 IP、云存储桶）；支持自定义脱敏词、自定义前缀 / 正则规则、按类设置处理方式（遮蔽 / 提醒 / 放行）、从不脱敏清单、实时「试一试」预览与脱敏记录弹窗。

#### 数据与存储中的进阶能力

- **数据管理**：统计记录与会话标题的去重导入导出、历史保留天数与清理预览、一键打开数据目录。
- **运维工具**：保持系统唤醒、每日 warm-up、OTLP 用量导出、集中查看本机各 Agent 版本。
- **共享指令与子代理**：一段共享指令写入 Claude Code、Codex、Gemini、OpenCode、Qwen、Droid 的用户级指令文件（只写 Jolu 标记区块内，区块外保留你的内容）；子代理按各工具原生格式同步，被你手动改过的文件不再覆盖。
- **WSL 里的工具**：将 WSL 发行版中的工具接入本机模型路由（见上文 Agent 一节）。
- **成本调优建议**：按本机近期真实调用逐条回放，给出 Claude Code / Codex 的建议压缩窗口与提示词缓存时长（5 分钟 vs 1 小时），只读建议不改配置。

## 读懂统计数据

| 指标 | 含义与注意事项 |
| --- | --- |
| 本地 Token | 来自本机留存的会话记录，按平台聚合，不能视为单个账号或 Key 的独立账单 |
| 新增输入 | 排除可识别的缓存重读部分，用来观察新输入的消耗 |
| 缓存读取 / 创建 | 分别反映复用已有缓存和创建缓存；不同来源提供的字段不同 |
| 灵动岛增量 | 反映支持来源的新鲜 Token 增量，与含缓存重读的总量口径不同 |
| 订阅额度 | 服务商返回的账号或套餐窗口，可能涵盖其他设备上的使用 |
| 估算费用 | 按可识别模型和生效价目推算；不是最终账单，不等同于订阅套餐扣款 |
| 积分 | 来源已上报的消耗积分；除非明确标注，否则不是账户剩余积分 |
| `—` / 不支持 / 查询失败 | 分别按界面状态理解；不能统一当作数值零 |

因此，本地 Token、灵动岛增量和官方额度无需完全一致。跨设备使用、历史记录缺失、缓存统计方式和服务商刷新延迟都可能造成差异。

## 更新与数据保留

应用默认启动时检查一次更新，之后每 30 分钟检查；发现新版本会在后台下载并校验签名，页头出现绿色版本按钮，点击后自动安装并重启。也可以从 [GitHub Releases](https://github.com/meilule/Jolu/releases) 下载新版安装包直接覆盖安装。

设置与统计保存在应用数据目录，覆盖安装会继续使用原目录。灵动岛连接、显示偏好、主窗口位置、自动化任务与运行记录都会持久化。

**统计导出与完整备份有区别：**

- 设置中的 **导入 / 导出** 用于统计记录和会话标题，导入会去重；不包含连接与凭证。
- 如需备份完整本机状态，先在设置中打开数据目录，再从托盘完全退出应用，复制整个目录。
- 完整目录可能包含凭证，只应保存在可信位置。跨设备恢复后仍可能需要在原工具中重新登录。

发行方式和版本递增规则见[版本号规则](./docs/release-versioning.md)。

## 隐私与本地存储

```text
本机会话文件 ──增量读取、去重──→ 本地 SQLite ──→ 主窗口 / 灵动岛
服务商接口   ──使用当前连接查询额度──────────→ 额度窗口
自动化任务   ──在本机调用 claude / codex──────→ 运行记录
模型路由     ──本机回环转发（可选隐私脱敏）──→ 上游模型服务
```

- 统计记录保存在本机 SQLite 数据库 `usage.db`，运行偏好保存在 `settings.json`。Windows 默认应用目录为 `%APPDATA%\dev.ningz.jolu`，可在设置的数据区域打开。
- 额度检测、凭证刷新、模型查询等会访问对应服务，并按接口要求发送授权信息；不能将“本地存储”理解为“完全不联网”。
- 自动化任务在本机调用原工具执行，不经过 Jolu 的服务器；Skills 与 MCP 的写入会修改对应工具的目录与配置，所有写入前都会先备份到应用数据目录。
- 如主动启用本地代理或模型路由，模型请求会经过本机转发至配置的上游，接入的工具配置也会改变；断开时按快照逐键还原。
- 开启 **隐私脱敏** 后，经模型路由发出的请求会先把密钥与敏感信息换成占位符或同格式假密钥，回复到达后再还原；替换表仅驻留内存、不落盘。
- API Key 只在后端处理，界面列表以脱敏形式展示；不要公开完整数据目录或凭证文件。

## 常见问题

<details>
<summary>安装后没有统计数据怎么办？</summary>

确认目标 AI 工具已经产生本机会话，在用量统计里选择正确的时间范围、口径与供应商。只有在线账号但没有本机记录时，不会自动补出跨设备历史。Trae 等未接入本机会话的平台也不会显示完整 Token 统计。

</details>

<details>
<summary>为什么有 Token，却没有订阅额度？</summary>

本机统计与在线额度独立。检查该平台是否支持额度查询、授权是否有效、服务地址能否识别。API Key 可用不代表拥有订阅额度查询权限。

</details>

<details>
<summary>自动化任务为什么没有执行？</summary>

先看任务状态：执行账号不是原工具当前登录的账号时，运行会停在「需要处理」；额度不足时会进入「等待额度」；Jolu 被完全退出或电脑休眠期间不会调度。也请确认原工具已安装、项目目录可访问。

</details>

<details>
<summary>在原工具中继续打不开怎么办？</summary>

目前只支持 Claude Code 与 Codex。弹窗会检查工具是否安装、项目目录是否还在；任一项未通过时，仍可复制会话 ID 后手动在原工具里恢复。

</details>

<details>
<summary>灵动岛或主窗口找不到了怎么办？</summary>

从系统托盘打开主窗口，在灵动岛页确认已显示灵动岛。若曾更换显示器或分辨率，使用「重置窗口位置」。Windows 托盘图标也可能被收纳到隐藏图标区域。

</details>

<details>
<summary>为什么浏览器预览或静态快照的数据与桌面应用不同？</summary>

浏览器预览（`pnpm dev`）和静态脱敏快照（`pnpm snapshot`）都只使用合成示例数据展示界面，不会读取本机的真实凭证和统计。查看真实用量请运行桌面版本。

</details>

## 开发与构建

技术栈：**Tauri 2 · Rust · React 19 · TypeScript · Vite · Tailwind CSS 4 · SQLite**。主窗口与胶囊灵动岛设计依据是 [`docs/ui/jolu-new.pen`](./docs/ui/jolu-new.pen)，经典灵动岛 / 托盘 / 右键菜单设计依据是 [`docs/ui/Jolu.pen`](./docs/ui/Jolu.pen)，开发规范见 [AGENTS.md](./AGENTS.md)。

在仓库根目录执行：

```bash
pnpm install
pnpm --dir frontend install

# 浏览器界面预览（示例数据）
pnpm dev

# 桌面开发（连接 Rust 后端和本机数据）
pnpm tauri dev

# 构建零敏感数据的单文件静态 UI 快照（output/jolu-ui-snapshot.html）
pnpm snapshot

# 基于静态快照批量重拍 README 产品截图（docs/assets/readme/）
node scripts/dev/capture-readme-shots.mjs

# 前端类型检查、架构门禁与单元测试
pnpm --dir frontend typecheck
node scripts/dev/check-frontend-architecture.mjs
node --test frontend/src/lib/*.test.mjs frontend/src/hooks/*.test.mjs

# 后端分层门禁与单元测试
node scripts/dev/check-backend-architecture.mjs
cargo test --manifest-path backend/Cargo.toml

# 打包本地 Windows 安装包（NSIS，不生成正式更新签名产物）
pnpm tauri build --config '{"bundle":{"createUpdaterArtifacts":false}}'
```

安装包位于 `backend/target/release/bundle/nsis/`。首次 Rust 编译耗时较长；开发端口冲突时 `scripts/dev/tauri.mjs` 会自动顺延端口并同步 `devUrl`。

### 命令行 `jolu`

命令行工具不随安装包分发，需要从源码构建：`cargo build --release --manifest-path backend/Cargo.toml --bin jolu_cli`。它读写和桌面端同一个数据目录（可用 `JOLU_DATA_DIR` 指定），`jolu help` 列出全部用法。常用的几条：

```bash
jolu status                       # 模型路由总览与各工具的接入状态
jolu catalog                      # 模型目录
jolu tune --days 30               # 成本调优建议（只读）
jolu claude run --model kimi/k2   # 让这一次的 Claude Code 走模型路由，不改 ~/.claude/settings.json
echo sk-... | jolu provider add custom 我的网关 --base-url https://… --protocol openai --model …
jolu group add main rotate kimi/k2 zcode/glm-5   # 新建路由分组，立即生效
jolu settings set dnd on          # 改白名单里的设置，桌面端 2 秒内生效
jolu use 日常编码                  # 切换 Profile（由运行中的桌面端执行）
```

Key 只从标准输入读，不放在命令行参数里；`save` / `use` / `serve` 需要桌面端正在运行。

开发验证边界见 [未验证项清单](docs/todo/2026-10-22-unverified-integrations.md)。检查更新默认启用，构建时同时设置 `JOLU_UPDATES_ENABLED=0` 和 `VITE_JOLU_UPDATES_ENABLED=0` 可停用。OpenCode 统计支持 JSON / SQLite V1/V2；落盘 output 表示可见输出，Jolu 将其与独立 reasoning 相加；总量优先采用来源的 total，缺失字段保持未知。

### 项目结构

```text
jolu/
├─ frontend/          React 19 多窗口前端、组件库与脱敏示例数据
│  └─ src/
│     ├─ ui/ icons/ motion/ theme/   新版主窗口基础组件、语义图标、动效与设计令牌
│     ├─ views/       主窗口各模块、经典/胶囊灵动岛、启动页、托盘与右键菜单
│     ├─ components/  agents、automation、checkin、gateway、island、mcp、providers、sessions、settings、skills、usage 等
│     ├─ hooks/       设置、连接、额度、灵动岛与查询 hooks
│     ├─ lib/         API 桥接、平台目录与纯逻辑
│     └─ snapshot/    零真实数据的单文件静态 UI 快照构建入口
├─ backend/           Tauri 2 / Rust 后端（单向分层，22 个领域目录）
│  └─ src/            commands、app、service、gateway、proxy、auth、quota、checkin、collectors、usage、pricing、sessions、handoff、automation、skills、library、agents、ops、db、settings、infra
├─ docs/              设计稿、品牌素材、README 截图与版本规则
└─ scripts/           截图与快照构建、图标生成、架构门禁、发布与验收脚本
```

采集器增量读取本机记录并去重写入 SQLite；额度模块查询当前连接对应的服务；自动化调度器在后台按队列调用本机工具。平台能力定义见[平台目录](./frontend/src/lib/platformCatalog.json)。

## 反馈与许可证

- [提交问题或建议](https://github.com/meilule/Jolu/issues)：请提供版本、操作系统、复现步骤、预期与实际结果；截图和日志请隐藏凭证。
- [发行记录](https://github.com/meilule/Jolu/releases) · [路线图](./docs/plans/2026-10-21-jolu-development-roadmap.md)
- 仓库原说明标注为 MIT，独立的 LICENSE 文件尚未补充。欢迎提交有明确问题描述和验证说明的改进。

## Community 社区

[linux.do](https://linux.do/) - A thriving developer community.

## Star History

<a href="https://www.star-history.com/?repos=meilule%2FJolu&amp;type=date&amp;legend=top-left">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/chart?repos=meilule/Jolu&amp;type=date&amp;legend=top-left&amp;theme=dark" />
    <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/chart?repos=meilule/Jolu&amp;type=date&amp;legend=top-left" />
    <img alt="Jolu Star History" src="https://api.star-history.com/chart?repos=meilule/Jolu&amp;type=date&amp;legend=top-left" width="100%" />
  </picture>
</a>
