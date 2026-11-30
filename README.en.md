<div align="center">

# Jolu

**All your AI coding tools, managed in one place.**

Quota and sessions always on your desktop island · One-click & automatic daily check-in · Tasks that wait out quota limits and resume on their own · One local address for every model and MCP tool

[![Release](https://img.shields.io/github/v/release/meilule/Jolu?label=release&logo=github)](https://github.com/meilule/Jolu/releases/latest)
![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-blue)

[Download](https://github.com/meilule/Jolu/releases/latest) · [Report an issue](https://github.com/meilule/Jolu/issues)

[简体中文](./README.md) | English

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/assets/readme/island-collapsed-dark.png" />
  <img src="./docs/assets/readme/island-collapsed.png" alt="Jolu desktop island" width="448" />
</picture>

</div>

> All screenshots are captured automatically from the sanitized static UI snapshot (`pnpm snapshot`). Every account, project and metric shown is synthetic example data with no real credentials or private files. Actual numbers depend on local records, connection authorization and what each provider returns.

## Highlights

### Island: quota and sessions always on your desktop

No window switching, no web dashboards. The floating island keeps your current quota, reset countdown, running sessions, token deltas and context warnings visible right on your desktop.

| Classic card · Collapsed | Classic card · Expanded |
| --- | --- |
| <picture><source media="(prefers-color-scheme: dark)" srcset="./docs/assets/readme/island-collapsed-dark.png" /><img src="./docs/assets/readme/island-collapsed.png" alt="Classic island collapsed" /></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="./docs/assets/readme/island-expanded-dark.png" /><img src="./docs/assets/readme/island-expanded.png" alt="Classic island expanded" /></picture> |
| 5-hour / 7-day quota, reset countdown and session deltas | Subscription quota, smart-follow switcher, running sessions and today's local tokens |

- **Double-click** to expand or collapse; **drag to a screen edge** to dock out of the way.
- **Smart follow active Agent & account**: the main island automatically tracks whichever tool is actively writing and follows local account switches; when multiple tools write concurrently, it locks the primary island and pops a detached bubble for one-click cycling, hiding stale quota whenever an unregistered key is detected.
- Open up to **8 clones**, each pinned to a different account or tool; sibling islands in the same routing group can also display traffic failover flow.
- **Background permission-wait alerts (Claude Hooks / Codex Notify)**: off by default; when enabled, injects lightweight hooks that pin an amber alert on the island whenever a background terminal waits for confirmation, with zero-residue restore when disabled or uninstalled.
- The **right-click menu** switches connections, adjusts docking, pins on top, toggles do-not-disturb and spawns or removes clones (at least one island always stays open).
- The dot on the tray icon mirrors quota state: green normal, yellow near limit, red exhausted, grey unknown. Left-click the tray icon to open the main window; closing the main window keeps the island, collector and automation scheduler running (quit completely from the tray menu).

<img src="./docs/assets/readme/context-menu.png" alt="Island right-click menu" width="268" />

#### Capsule style: matte hardware surface & animated bot

Switch the style to **Capsule** on the **Island** page (`island_style`; classic card remains the default). Both styles share the exact same live data; the capsule renders a unified dark matte hardware surface (`#0B0E0D`) with continuous SVG contours and crisp edges on both light and dark wallpapers—no window frame and no dead click margins.

| Capsule + liquid detached bubble | Expanded card |
| --- | --- |
| <picture><source media="(prefers-color-scheme: dark)" srcset="./docs/assets/readme/island-capsule-dark.png" /><img src="./docs/assets/readme/island-capsule.png" alt="Capsule island with dual quota rings, bot, context alert and detached session bubble" width="280" /></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="./docs/assets/readme/island-capsule-expanded-dark.png" /><img src="./docs/assets/readme/island-capsule-expanded.png" alt="Expanded capsule card showing quota rings, active sessions, daily source breakdown and wired gateway agents" width="320" /></picture> |
| Dual 5h / 7d quota rings wrap the bot; parallel sessions or quota-waiting tasks split out as a liquid bubble | Double-click to inspect quota rings, running sessions, daily breakdown, wired tools and Daily Recap |

- **Live routing & context alerts**: displays live request flow (`tool → group → source`), reroute / failure morphing cues, stacked multi-tool icons and context-window warnings (e.g., `Context 84% · compact suggested`).
- **Expressions, gaze & interactions**: the bot changes expressions and mini prop cues based on state while tracking cursor and main-window direction; **long-press the bot** to open the quick-action wheel, or open the **Daily Recap** achievement card from the expanded view.
- **Expand & dock**: double-click to expand, press Esc or click outside to collapse, and **drag directly while expanded**. Left/right docking collapses into a compact edge tab that peeks on hover; top/bottom docking stays full-width by default (configurable on the Island page).

### Check-in & auto check-in: claim daily rewards effortlessly

![Check-in](./docs/assets/readme/panel-checkin.png)

- **Glossy reward coupons & stamps**: covers WorkBuddy (China / Global), Qoder (China / Global), Trae (China / Global) and **ZCode gift packs**, with quick filters (All / Ready / Claimed / Auto) and per-card weekly/monthly streak indicators.
- **Auto check-in**: global master switch plus per-account opt-in on `00:05` / `10:05` scheduled windows; expired logins automatically pause auto check-in and surface a one-click re-login recovery button.
- **One-click batch & per-account retry**: claim all eligible accounts in sequence, retry individual failures without double-claiming, manage multiple accounts per platform with **Batch manage**, and click the eye icon to mask account labels for sharing screenshots.
- **Scope**: manual and automatic daily check-in covers WorkBuddy (China), Qoder (China & Global) and Trae (China). ZCode offers promotional token gift packs claimed in its client (shown truthfully as gift packs rather than daily check-in). WorkBuddy AI settles rewards automatically after valid tasks, and Trae Global has no official daily check-in yet.

### Out of quota? It waits and resumes on its own

![Automation: waiting for quota and resuming](./docs/assets/readme/automation-wait.png)

Hand tasks to Claude Code or Codex without losing progress when quota runs out:

- **Quota runs out mid-run**: finished file edits and session progress stay intact, the task transitions to "Waiting for quota", and the detail view shows expected recovery time and next check.
- **Quota recovers**: Jolu re-checks both 5-hour and weekly windows and continues in the **original session** instead of starting over. If safe resumption isn't possible, the task is flagged for manual follow-up.
- **Start modes**: run immediately, on a schedule (once / daily / weekly), or directly "after quota recovers" to queue heavy work for the exact reset time.
- **Per-account queue & sidebar schedule**: the task list includes a live waiting-quota ring and upcoming schedule sidebar; tasks sharing an account run sequentially, and run records track execution time separately from waiting time.

![Automation task list](./docs/assets/readme/panel-automation.png)

- Choose the tool, account, model, project directory, enabled Skills and target session (or bring a session and project straight from Sessions).
- Tasks run with the tool's currently signed-in account—Jolu never switches logins behind your back—and re-verify Skills and login state before both initial runs and resumes.
- Local scheduling requires Jolu to stay running in the background; missed schedules during sleep or shutdown are marked "missed" so you choose whether to catch up.

## Contents

- [Highlights](#highlights)
- [Feature overview](#feature-overview)
- [Supported platforms and quotas](#supported-platforms-and-quotas)
- [Download and install](#download-and-install)
- [Getting started](#getting-started)
- [Using each module](#using-each-module)
- [Understanding the numbers](#understanding-the-numbers)
- [Updates and data retention](#updates-and-data-retention)
- [Privacy and local storage](#privacy-and-local-storage)
- [FAQ](#faq)
- [Development](#development)
- [Feedback and license](#feedback-and-license)
- [Community](#community)
- [Star History](#star-history)

## Feature overview

The redesigned main window brings all 10 modules into a cohesive workspace with a live island quota summary pinned at the bottom of the sidebar.

| Module | What it does |
| --- | --- |
| Island | Desktop-resident quota, reset countdown, session deltas and live routing flow; classic card & R2 obsidian capsule styles, smart follow, edge docking, up to 8 clones, quick-action wheel and background permission alerts |
| Providers | Connect subscription accounts, API keys and locally signed-in tools across Claude, Codex, Gemini, Grok, OpenCode, ZCode, Qoder, WorkBuddy, Trae, Ollama, Croli and custom providers |
| Check-in | Reward coupon cards for WorkBuddy, Qoder, Trae daily check-in and ZCode gift packs; one-click batch stamp, scheduled auto check-in, retry and privacy masking |
| Usage | Overview, analysis and call details; filter across local records and gateway logs, toggle USD / CNY, manage budgets & custom model pricing, and export CSV |
| Sessions | Browse local sessions grouped by project, search titles, IDs or text, read messages and tool calls, incrementally compact into handoff Markdown, or continue in the original tool |
| Automation | Run Claude Code / Codex tasks now, on a schedule, or once quota recovers; keeps progress when quota exhausts, queues per account and re-checks Skills before resuming |
| Extensions | Unified management for **Skills** and **MCP Tools**: cross-tool Skills scanning, editing, Git import and auto-backup; MCP sync across 8 Agents, per-tool disabling and **MCP Router** gateway hub |
| Agent | Detects installed AI tools and versions automatically; **14 built-in tools** wire to model routing in one click plus custom tools, with change previews before wiring and per-key snapshot restore on unwire |
| Model routing | One local address combining official subscriptions, official keys and third-party keys; visual port configuration, overview, context breakdown, route log, vendor model pools with auto rotation, routing groups, external access and middleware |
| Settings | General, Appearance, Network & proxy, dedicated **Privacy masking** tab, Data & storage (operations, shared instructions & subagents, WSL wiring, cost tuning advice), Notifications and About |

![Jolu main window · Usage](./docs/assets/readme/panel-usage.png)

Local statistics and online quotas are independent: **having local sessions does not mean the account quota can be queried, and having a quota does not mean sessions were recorded locally.**

## Supported platforms and quotas

### AI tools

| Platform | Main capabilities | Limits |
| --- | --- | --- |
| Claude Code | Local sessions & messages, token/cost estimates, official subscription & supported gateway quotas, continue in tool, automation, Skills / MCP management, one-click model routing | Quotas need valid authorization; API key traffic through local proxy / gateway can be attributed per connection |
| Codex | Local sessions & messages, token/cost estimates, official subscription & supported gateway quotas (including live upstream model catalog fetch), continue in tool, automation, Skills / MCP, one-click routing | Local usage outside the gateway merges per platform; remote compaction for third-party models while keeping ChatGPT sign-in is handled by Jolu |
| Gemini CLI | Local sessions & token deltas (including thinking & tool tokens), Google login / independent browser OAuth quota checks, list-price cost estimates, Skills / MCP, one-click routing | API keys do not provide quota/balance; costs are list-price estimates |
| Grok | Local OAuth or browser device auth for SuperGrok subscription & credits, API connection and routing adapter | No local session statistics; API prepaid balance needs separate admin auth |
| OpenCode | Local usage collection (JSON / SQLite V1/V2), subscription & API connections, Skills / MCP, one-click routing | Reads OpenAI subscription from the original tool or independent OAuth without modifying original login |
| ZCode | Local usage & session states, BigModel Coding Plan key / account quota, promotional gift-pack claiming, Skills / MCP, one-click routing | Team and Start Plan availability depends on provider permissions |
| Qoder / Qoder CN | China & Global login / independent browser auth for quotas & credits, local records, daily check-in, Skills / MCP, one-click routing | Quota checks never send model prompts; model forwarding runs only when enabled in Model routing |
| WorkBuddy | China & Global local usage, cache & credits, China daily check-in, read-only Skills scan, MCP management, one-click routing | Consumed credits are not remaining credits; WorkBuddy AI settles rewards automatically |
| Trae | China & Global login / independent auth quota checks, China daily check-in, Skills scan | No local session statistics; private enterprise domains unsupported |
| Ollama | Reads local official login & `/api/balance` quota, plus Cloud API Key connection | Local models incur no cloud charges |
| Croli | Independent browser OAuth sign-in, exchanging local login for a dedicated gateway key, or direct API key; reads credits & daily free quota | Credits and daily free quota require subscription login (browser OAuth or local import); multi-account isolated |
| Antigravity CLI | Read-only local session & usage collection (including TTFT and duration), one-click routing | Never modifies tool data or reads credentials |
| Kimi Code / Pi / DeepSeek Harness / Qwen Code | Read-only local session usage collection & cost estimates, one-click routing (all 4 have built-in wiring) | Never reads credentials; tools without message transcripts are clearly labeled |

Custom providers support explicit base URLs, protocols and API keys, and automatically recognize supported coding plans, official balances and `sub2api` / `new-api` / `one-api` gateways. Always rely on the capabilities shown inside the app rather than inferring support from an icon or plan name.

### Quota providers

A platform is the tool you use; a quota provider is who supplies the quota. For example, using a Kimi coding plan inside Claude Code still counts as Claude Code on the platform side.

| Provider | Detection | Shown |
| --- | --- | --- |
| Claude / Codex / Gemini official subscription | Reads CLI local login or independent browser OAuth | Subscription windows, per-model limits and reset times |
| Zhipu GLM / Z.ai | Detects China or international edition from base URL | Personal plan window usage |
| Kimi | Detects Coding base URL | 5-hour and weekly windows |
| MiniMax | Detects China or international base URL | 5-hour window and weekly window when returned |
| ZenMux | Queries supported base URLs | Quota windows and amounts returned by the API |
| OpenCode Go | Detects Go base URL | Rolling, weekly and monthly windows |
| Grok / Ollama / Croli | Reads local login or device / independent OAuth | Subscription remaining %, balance, credits or daily free quota |

Volcengine Ark plan quotas require a control-plane AccessKey. Jolu never stores high-privilege credentials like that and therefore shows them as "unsupported". Unknown, unsupported or failed queries are shown explicitly and never mean "zero remaining".

## Download and install

Download the package for your platform from [GitHub Releases](https://github.com/meilule/Jolu/releases/latest):

| Platform | File | Notes |
| --- | --- | --- |
| Windows 10 / 11 x64 | `Windows-x86_64-Setup.exe` | Installer, with automatic in-app updates |
| Windows 10 / 11 x64 | `Windows-x86_64-Portable.zip` | Portable, unzip and run; requires WebView2, update manually |
| macOS (Apple silicon / Intel) | `macOS-arm64.dmg` / `macOS-x86_64.dmg` | Not signed with an Apple developer ID; allow in System Settings on first launch |
| Linux x86_64 | `Linux-x86_64.AppImage` / `Linux-x86_64.deb` | — |

- Windows is the primary platform where features and acceptance tests are built and verified. macOS and Linux builds compile and install, but have not been systematically tested on real machines and some local-reader features may not work.
- Each release has its own release page; download older versions from their corresponding pages.
- The Windows installer lets you choose the install folder (default `%LOCALAPPDATA%\Jolu`; in-app updates install back into the same folder), creates Start menu and optional desktop shortcuts, and preserves app data on uninstall by default. Tick "Also delete all Jolu local data" on the uninstall confirmation page to remove it (cannot be undone).

## Getting started

### 1. Launch

A handwritten reveal splash screen appears briefly while local data initializes, then opens straight into the main window with no artificial delay. The island appears on screen and can be dragged or docked. Launching again focuses the running instance rather than starting a duplicate.

### 2. Prepare data sources

Sign in to or configure your AI coding tools and run at least one session. Jolu reads existing local records and never fabricates usage data.

### 3. Connect tools on the Providers page

![Providers: connect your AI tools](./docs/assets/readme/panel-providers.png)

1. Open **Providers → Connections**, click **Import from local** to scan signed-in tools, or click connect on any card.
2. Follow the prompt to read local credentials, complete independent browser OAuth, or enter an API key.
3. Switch to **Accounts** to inspect connected accounts, subscription quotas, balances and sync status.

### 4. Choose island style and connection

![Island settings](./docs/assets/readme/panel-island.png)

Under **Connections & clones**, pick the main island's connection, turn on **Smart follow active Agent & account**, or open up to 8 clones for different accounts. The same page switches instantly between **Classic card** and **Capsule** styles and configures live route flow, reroute cues, background permission-wait hooks and edge docking.

### 5. Confirm on the Usage page

Send one request in your AI tool and open **Usage → Overview** to see today's metrics. If nothing appears, check the date range, source scope and provider filters, or consult the [FAQ](#faq).

## Using each module

Island, Check-in and Automation are covered in [Highlights](#highlights).

### Usage: from totals to single calls

- **Overview**: total tokens, call count, estimated cost (with live USD / CNY toggle), input cache hit rate, stacked 2-hour daily chart (switchable across Token / Requests / Cost / Cache hit rate), top 5 models, provider breakdown and top sessions.
- **Budgets & pricing**: open budget and price tables from the page header; unrecognized models offer a direct button to fill in custom pricing.
- **Analysis**: year-long activity heatmap, active time today and active days this week and month.
- **Calls**: per-call model, tokens, duration, canceled and error states, multi-source scope filtering (local records vs gateway logs), keyword search and CSV export.
- Click a bar or model to drill into matching calls; click a session row to jump straight to Sessions.

Latency, time to first token and status codes appear only when reported by the source; missing fields do not mean a request failed.

### Sessions: read, compact and resume local sessions

![Sessions](./docs/assets/readme/panel-sessions.png)

- Header summarizes thread count, total tokens, cache hit rate, input/output split and source files; sessions group by project on the left with provider, account, project, time filters and sorting.
- Search titles, session IDs or message content (press Enter).
- Inspect messages and tool calls read-only on the right; "Session info" displays directory, models, tokens and estimated cost.
- **Continue in tool** verifies Claude Code / Codex installation and project folder before opening a new console to resume.
- **Create automation** pre-fills a new task with the session and project; **Compact session** generates incremental handoff summaries with conversational refinement and Markdown export.

### Extensions: manage Skills and MCP Tools in one place

**Extensions** in the sidebar brings **Skills** and **MCP Tools** together behind a segmented header switch.

#### Skills

![Extensions · Skills](./docs/assets/readme/panel-skills.png)

- Scans global and project Skills directories of Claude Code, Codex, Gemini, OpenCode, Qoder, Trae and ZCode (plus read-only WorkBuddy `.codebuddy/skills` and custom read-only directories); projects auto-populate from local sessions or can be added manually.
- File tree with Markdown preview, create / edit / copy across tools, HTTPS Git repository import and line-by-line draft vs disk diff.
- Claude Code / Codex toggle per copy; Gemini / OpenCode toggle by name rule. Every write, overwrite or removal creates a backup first.

#### MCP Tools & MCP Router (Gateway Hub)

![Extensions · MCP Tools](./docs/assets/readme/panel-mcp.png)

- **Unified sync across 8 Agents**: add, toggle and distribute MCP servers to **Claude Code, Codex, Gemini CLI, OpenCode, ZCode, Qoder, Qoder CN and WorkBuddy** with global or project scope, including the built-in zero-config `jolu-search` web search server.
- **Local import & paste parser**: **Import from local** scans existing configs with a read-only diff preview, or paste raw JSON / TOML snippets to parse automatically.
- **Per-tool disabling & tamper protection**: probe sub-tools exposed by any server and selectively disable high-risk tools (such as write/drop SQL operations); content-hash ownership detects manual edits ("Manually edited") and skips overwriting them; secrets require environment-variable references and every write is backed up first.
- **MCP Router (Gateway Hub)**: direct mode by default; turn on Gateway Hub so multiple Agents share one Jolu-managed background MCP process—config changes, toggles and per-tool filters apply immediately without rewriting every tool's config file, and turning it off cleanly restores direct entries.

### Agent: wire tools to model routing in one click

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/assets/readme/panel-agents-dark.png" />
  <img src="./docs/assets/readme/panel-agents.png" alt="Agent page: detected AI tools as cards with one-click switches to wire or unwire" />
</picture>

- **Agent** lists detected AI tools with versions, All / Wired / Available filters and search; the switch on each card wires or unwires instantly while status pills surface config consistency, restart notices and drift.
- **14 built-in tools wire in one click**: Claude Code, Codex, Gemini CLI, OpenCode, ZCode, Kimi CLI, DeepSeek Harness, Pi, Pencil, Qoder, Qoder CN, Qwen Code, Antigravity CLI and WorkBuddy. Preview config edits before wiring; Jolu touches only the keys it manages and restores your pre-wiring snapshot key-by-key on unwire without clobbering manual edits.
- **Detail view**: configure up to 6 model tiers (opus / sonnet / haiku …) and subagent model for Claude Code, or default & menu models for other tools; the "Changes" tab shows exact lines written.
- Tools detected without built-in wiring (e.g., Cline, Copilot CLI) can be wired via **Add tool** using custom JSON / TOML / env paths and keys.
- **Tools inside WSL**: wire Claude Code, Codex and OpenCode inside a WSL distro from **Settings → Data and storage** (mirrored uses 127.0.0.1; NAT uses host address + a dedicated client key once LAN sharing is enabled).
- A subset of newer adapters (Pencil, Qoder, Crush) and WSL wiring remain under ongoing real-machine verification.

### Model routing: one local address for every account

**Model routing** combines official subscriptions, official keys and third-party keys behind one local address, letting every tool pick `<source>/<model>` or `group/<name>`. Nothing forwards by default—Jolu listens on loopback only while relaying is started (with visual port editing and Windows reserved-port fallback) and returns tools to direct mode when stopped.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/assets/readme/gateway-overview-dark.png" />
  <img src="./docs/assets/readme/gateway-overview.png" alt="Model routing overview: relay toggle, request & token trends, default strategy, source quota ring, alerts, latency distribution and active sessions" />
</picture>

- **Overview**: loopback address & relay toggle, today's request and token trends with cache hit rate, default strategy quick switch, LAN sharing and middleware status, source quota ring, "Needs attention" alerts (high context usage, config drift, newly detected tools), P50 / P95 response latency chart and active sessions.
- **Session context observation**: click any active session to inspect its exact context breakdown—system prompt, tool definitions, Skills, memory, files, tool results and conversation—in stacked bar or treemap views scaled to upstream usage. Tool results store only redacted summaries, never raw bodies.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/assets/readme/gateway-session-dark.png" />
  <img src="./docs/assets/readme/gateway-session.png" alt="Session observation: request path, context occupancy, prompt cache and categorized context breakdown" />
</picture>

- **Model pool & routing groups**: one unified view manages both vendor model pools and routing groups—multiple accounts or API keys for the same vendor automatically pool and rotate on quota exhaustion or rate limits (with cooldown timers and one-click priority override); fetch live upstream model lists (including Codex subscriptions) or add model IDs manually, and enabled models sync into Agent model menus.

![Model routing · Model pool & routing groups](./docs/assets/readme/gateway-pool.png)

- **Routing groups**: bundle models across vendors under `group/<name>` with order, rotate, usage / remaining-quota, smart, pace or intent strategies (a lightweight model classifies task complexity and dispatches to strong or light tiers); exhausted members step aside automatically and individual members can be paused.
- **Route log**: records timestamp, caller tool, requested model, routing decision explanation, actual source, latency, privacy masking hits and outcome.
- **External access**: LAN sharing is off by default; issue named client keys with expiration, model allow-lists, read-only mode and daily request/token caps.
- **Middleware**: model-name mapping, parameter overrides, extra system prompt, keyword blocking, think-tag handling and custom JS hooks with dry-run testing before saving.
- **Protocol translation**: Chat-only third-party models work seamlessly with Codex (Responses API) and Claude Code (Anthropic Messages API); when Codex keeps ChatGPT sign-in while calling third-party models, Jolu handles remote compaction transparently.
- **Failing sources & safety**: paused, unauthorized or exhausted sources stay visible with clear reasons and return 401 / 429 / 503 accordingly; listens on loopback only (unless LAN sharing is enabled) with `Host` / `Origin` checks; auto-escapes back to direct mode after consecutive failures, or manually via **Emergency direct fallback**. Unwiring never deletes accounts, keys or history.
- Grok, OpenCode, ZCode, Qoder, Trae and both WorkBuddy editions have subscription adapters; **Qoder and Trae still await further real-account verification**.

### Settings & privacy masking

![Settings](./docs/assets/readme/panel-settings.png)

Settings is organized into 7 categories: **General** (launch at login, silent start, default page, refresh interval), **Appearance** (light / dark / system, zoom, density, reduce motion), **Network & proxy** (system / proxy / direct, diagnostics, built-in search plugin), **Privacy masking**, **Data & storage**, **Notifications** (do-not-disturb, balance & task alerts) and **About** (including per-platform verification evidence).

#### Privacy masking (dedicated tab)

![Settings · Privacy masking](./docs/assets/readme/panel-privacy.png)

- Requests sent to external vendors through Model routing are masked automatically before leaving your computer and restored seamlessly when replies arrive. Replacement maps stay in memory only—never written to disk—and if the engine is unavailable, requests fail closed with HTTP 503 rather than leaking plaintext.
- **Secrets & format-preserving keys**: masks API keys, PEM private keys, JWT / Bearer tokens, URL passwords and `.env` secrets; enabling **Preserve key format** substitutes same-prefix, same-length synthetic keys (e.g., `sk-proj-...`) so downstream validators don't reject them.
- **Personal data & custom rules**: covers emails, phone numbers, checksum-valid national IDs and bank cards, plus 10 optional categories (SSN, passport, IBAN, birthdays, MAC addresses, serial numbers, home-directory usernames, SSH hosts, public IPs, cloud buckets), custom words, custom prefix/regex rules, per-category actions (mask / warn / allow), allow-list, live dry-run preview and audit records dialog.

#### Advanced capabilities in Data & storage

- **Data management**: de-duplicated stats & session-title import/export, retention window, cleanup preview and data folder shortcut.
- **Operations**: keep system awake, daily warm-up, OTLP usage export and unified Agent version list.
- **Shared instructions & subagents**: sync one instruction block into user-level files for Claude Code, Codex, Gemini, OpenCode, Qwen and Droid (strictly inside Jolu markers); sync subagents in each tool's native format without overwriting user-modified files.
- **Tools inside WSL**: wire WSL distro tools to Model routing (see Agent section above).
- **Cost tuning advice**: replays recent local calls to recommend compaction thresholds and prompt-cache TTL (5 min vs 1 hour) for Claude Code / Codex—read-only advice, never modifies config.

## Understanding the numbers

| Metric | Meaning |
| --- | --- |
| Local tokens | From local session records, aggregated per platform; not a per-account or per-key bill |
| Fresh input | Input excluding recognizable cache reads, showing new prompt volume |
| Cache read / write | Reuse of existing cache vs cache creation; fields vary by source |
| Island delta | Fresh token deltas from supported sources; distinct from totals that include cache reads |
| Subscription quota | Account or plan windows returned by the provider, possibly including usage from other devices |
| Estimated cost | Calculated from recognized models and active price lists; not a final bill or subscription charge |
| Credits | Consumed credits reported by the source; not remaining credits unless explicitly labeled |
| `—` / unsupported / query failed | Read each as its own state; never treat them as zero |

Local tokens, island deltas and official quotas therefore do not have to match. Cross-device use, missing history, cache accounting and provider refresh delays all explain differences.

## Updates and data retention

Jolu checks for updates on launch and every 30 minutes thereafter. New releases download and verify signatures in the background, surfacing a green version pill in the header to install and restart. You can also install over an existing version from [GitHub Releases](https://github.com/meilule/Jolu/releases).

Settings and statistics live in the app data folder and persist across upgrades—including island connections, display preferences, window positions, automation tasks and run history.

**Statistics export is not a full backup:**

- **Import / export** in Settings covers usage records and session titles with de-duplication, excluding connections and credentials.
- For a full backup, open the data folder from Settings, quit Jolu completely from the tray, and copy the entire folder.
- The full folder may contain credentials—store it only in trusted locations. After restoring on another computer you may still need to sign in to original tools again.

See [versioning rules](./docs/release-versioning.md) for how releases are numbered.

## Privacy and local storage

```text
Local session files ──incremental read, de-dup──→ Local SQLite ──→ Main window / island
Provider APIs       ──query quota with the current connection──→ Quota windows
Automation tasks    ──run claude / codex locally──────────────→ Run records
Model routing       ──loopback relay (optional masking)───────→ Upstream providers
```

- Statistics live in the local SQLite database `usage.db`; preferences live in `settings.json`. The default Windows data folder is `%APPDATA%\dev.ningz.jolu`.
- Quota checks, token refreshes and model catalog queries contact the corresponding upstream services with authorization; "local storage" does not mean "offline".
- Automation runs your local tools directly without touching any Jolu server; Skills and MCP writes always back up affected files into the app data folder first.
- Enabling the local proxy or Model routing forwards model requests through loopback to your configured upstreams and updates wired tool configs; unwiring restores the snapshot key-by-key.
- With **Privacy masking** enabled, secrets and sensitive strings are replaced before leaving your machine and restored in replies using an in-memory map that never hits disk.
- API keys are handled exclusively in the Rust backend and shown masked in UI lists; never share the full data folder or credential files.

## FAQ

<details>
<summary>No statistics after installing?</summary>

Make sure the AI tool has produced local sessions and check the time range, scope and provider filters on the Usage page. Online accounts without local files do not backfill cross-device history, and platforms without local session logs (such as Trae) do not show full token statistics.

</details>

<details>
<summary>Why are there tokens but no subscription quota?</summary>

Local statistics and online quotas are independent. Check whether the platform supports quota queries, whether authorization is valid and whether the base URL is recognized. A working API key does not imply subscription quota access.

</details>

<details>
<summary>Why didn't my automation task run?</summary>

Check the task status: if the account differs from the tool's active login, the run pauses at "needs attention"; when quota is exhausted it waits for recovery; scheduling pauses while Jolu is fully quit or the computer sleeps. Also verify the tool is installed and the project directory is reachable.

</details>

<details>
<summary>"Continue in tool" doesn't open?</summary>

Currently supported for Claude Code and Codex. The dialog checks tool availability and project path; if either fails, copy the session ID and resume manually.

</details>

<details>
<summary>Can't find the island or main window?</summary>

Open the main window from the system tray and check that the island is visible on the Island page. After changing displays or scaling, click "Reset window position". On Windows, the tray icon may be tucked inside the overflow menu.

</details>

<details>
<summary>Why do the browser preview or static snapshot show different data?</summary>

Both the browser preview (`pnpm dev`) and static snapshot (`pnpm snapshot`) use synthetic demo data and never read real credentials or usage records. Run the desktop app to view real data.

</details>

## Development

Stack: **Tauri 2 · Rust · React 19 · TypeScript · Vite · Tailwind CSS 4 · SQLite**. Main window and R2 capsule UI follow [`docs/ui/jolu-new.pen`](./docs/ui/jolu-new.pen); classic island, tray and context menu follow [`docs/ui/Jolu.pen`](./docs/ui/Jolu.pen). See [AGENTS.md](./AGENTS.md) for conventions.

From the repository root:

```bash
pnpm install
pnpm --dir frontend install

# Browser preview with example data
pnpm dev

# Desktop development with Rust backend and local data
pnpm tauri dev

# Build sanitized single-file UI snapshot (output/jolu-ui-snapshot.html)
pnpm snapshot

# Re-capture README screenshots from the sanitized snapshot (docs/assets/readme/)
node scripts/dev/capture-readme-shots.mjs

# Frontend type check, architecture guard and unit tests
pnpm --dir frontend typecheck
node scripts/dev/check-frontend-architecture.mjs
node --test frontend/src/lib/*.test.mjs frontend/src/hooks/*.test.mjs

# Backend layering guard and unit tests
node scripts/dev/check-backend-architecture.mjs
cargo test --manifest-path backend/Cargo.toml

# Build a local Windows installer (NSIS, without signed updater artifacts)
pnpm tauri build --config '{"bundle":{"createUpdaterArtifacts":false}}'
```

The installer is written to `backend/target/release/bundle/nsis/`. The first Rust compile takes a while; `scripts/dev/tauri.mjs` automatically increments the dev port and syncs `devUrl` on conflicts.

### Command line: `jolu`

The CLI is not bundled in the installer; build from source with `cargo build --release --manifest-path backend/Cargo.toml --bin jolu_cli`. It shares the desktop data directory (override with `JOLU_DATA_DIR`); run `jolu help` for all commands:

```bash
jolu status                       # model routing overview and each tool's wiring
jolu catalog                      # model catalog
jolu tune --days 30               # cost tuning advice (read-only)
jolu claude run --model kimi/k2   # run Claude Code through model routing once without modifying ~/.claude/settings.json
echo sk-... | jolu provider add custom my-gateway --base-url https://… --protocol openai --model …
jolu group add main rotate kimi/k2 zcode/glm-5   # create a routing group immediately
jolu settings set dnd on          # update an allow-listed setting; desktop picks it up within 2s
jolu use daily                    # switch Profile (executed by the running desktop app)
```

Keys are read only from standard input, never CLI arguments; `save` / `use` / `serve` require the desktop app to be running.

See [unverified integrations](docs/todo/2026-10-22-unverified-integrations.md) for current verification scope. Update checks are enabled by default; set both `JOLU_UPDATES_ENABLED=0` and `VITE_JOLU_UPDATES_ENABLED=0` at build time to disable.

### Project structure

```text
jolu/
├─ frontend/          Multi-window React 19 frontend, component library & demo data
│  └─ src/
│     ├─ ui/ icons/ motion/ theme/   Redesigned primitives, semantic icons, motion & tokens
│     ├─ views/       Main modules, classic/capsule islands, splash screen, tray & menu
│     ├─ components/  agents, automation, checkin, gateway, island, mcp, providers, sessions, settings, skills, usage
│     ├─ hooks/       Settings, connections, quotas, island & query hooks
│     ├─ lib/         API bridge, platform catalog & pure logic
│     └─ snapshot/    Zero-sensitive-data single-file UI snapshot entry
├─ backend/           Tauri 2 / Rust backend (unidirectional layers, 22 domain modules)
│  └─ src/            commands, app, service, gateway, proxy, auth, quota, checkin, collectors, usage, pricing, sessions, handoff, automation, skills, library, agents, ops, db, settings, infra
├─ docs/              Design files, brand assets, README screenshots & release rules
└─ scripts/           Snapshot & screenshot capture, icons, architecture guards, release & acceptance scripts
```

Collectors incrementally parse local records into SQLite with de-duplication; the quota module queries upstream APIs for active connections; the automation scheduler dispatches local CLI runs per account queue. Platform capabilities live in [platformCatalog.json](./frontend/src/lib/platformCatalog.json).

## Feedback and license

- [Open an issue](https://github.com/meilule/Jolu/issues): include version, OS, reproduction steps, expected vs actual results, and mask any credentials in screenshots or logs.
- [Releases](https://github.com/meilule/Jolu/releases) · [Roadmap](./docs/plans/2026-10-21-jolu-development-roadmap.md)
- The repository description lists MIT; a standalone LICENSE file has not been added yet. Pull requests with clear problem statements and verification notes are welcome.

## Community

[linux.do](https://linux.do/) - A thriving developer community.

## Star History

<a href="https://www.star-history.com/?repos=meilule%2FJolu&amp;type=date&amp;legend=top-left">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/chart?repos=meilule/Jolu&amp;type=date&amp;legend=top-left&amp;theme=dark" />
    <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/chart?repos=meilule/Jolu&amp;type=date&amp;legend=top-left" />
    <img alt="Jolu Star History" src="https://api.star-history.com/chart?repos=meilule/Jolu&amp;type=date&amp;legend=top-left" width="100%" />
  </picture>
</a>
