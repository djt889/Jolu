import type { McpServerViewDto, McpTransport } from "./mcpApi"

export interface McpFilters {
  agent: string
  transport: "all" | McpTransport | "builtin"
  search: string
}

export const EMPTY_MCP_FILTERS: McpFilters = {
  agent: "all",
  transport: "all",
  search: "",
}

export const MCP_TRANSPORT_FILTER_OPTIONS = [
  { value: "all", label: "全部方式" },
  { value: "stdio", label: "本地命令" },
  { value: "http", label: "远程 HTTP" },
  { value: "sse", label: "远程 SSE" },
  { value: "builtin", label: "仅内置" },
] as const

const AGENT_LABELS: Record<string, string> = {
  "claude-code": "Claude Code",
  codex: "Codex",
  gemini: "Gemini CLI",
  opencode: "OpenCode",
  zcode: "ZCode",
  qoder: "Qoder",
  "qoder-cn": "Qoder CN",
  workbuddy: "WorkBuddy",
}

const AGENT_SHORT_LABELS: Record<string, string> = {
  "claude-code": "Claude",
  codex: "Codex",
  gemini: "Gemini",
  opencode: "OpenCode",
  zcode: "ZCode",
  qoder: "Qoder",
  "qoder-cn": "Qoder CN",
  workbuddy: "WorkBuddy",
}

const AGENT_DOT_TONE: Record<string, string> = {
  "claude-code": "bg-jn-logo-claude",
  codex: "bg-jn-logo-codex",
  gemini: "bg-jn-logo-gemini",
  opencode: "bg-jn-primary",
  zcode: "bg-jn-info",
  qoder: "bg-jn-viz-2",
  "qoder-cn": "bg-jn-viz-3",
  workbuddy: "bg-jn-viz-4",
}

export function mcpAgentLabel(id: string): string {
  return AGENT_LABELS[id] ?? id
}

export function mcpAgentShortLabel(id: string): string {
  return AGENT_SHORT_LABELS[id] ?? id
}

export function mcpAgentDotClass(id: string): string {
  return AGENT_DOT_TONE[id] ?? "bg-jn-text-3"
}

export function mcpTransportLabel(server: Pick<McpServerViewDto, "builtin" | "transport">): string {
  if (server.builtin) return "内置"
  if (server.transport === "http") return "远程 HTTP"
  if (server.transport === "sse") return "远程 SSE"
  return "本地命令"
}

export function filterMcpServers(servers: readonly McpServerViewDto[], filters: McpFilters): McpServerViewDto[] {
  const query = filters.search.trim().toLowerCase()
  return servers.filter((server) => {
    if (filters.transport === "builtin" && !server.builtin) return false
    if (filters.transport !== "all" && filters.transport !== "builtin" && server.transport !== filters.transport) {
      return false
    }
    if (filters.agent !== "all") {
      const target = server.targets.find((t) => t.agent === filters.agent)
      if (!target || !target.selected) return false
    }
    if (query) {
      const hay = [
        server.name,
        server.note,
        server.command,
        server.url,
        ...server.targets.filter((t) => t.selected).map((t) => mcpAgentLabel(t.agent)),
      ]
        .join(" ")
        .toLowerCase()
      if (!hay.includes(query)) return false
    }
    return true
  })
}

export function hasMcpFilters(filters: McpFilters): boolean {
  return filters.agent !== "all" || filters.transport !== "all" || filters.search.trim().length > 0
}

export interface McpStats {
  total: number
  builtinCount: number
  customCount: number
  enabledCount: number
  syncedAgentsCount: number
  attentionCount: number
  attentionNote: string
}

export function mcpStats(servers: readonly McpServerViewDto[]): McpStats {
  let builtinCount = 0
  let enabledCount = 0
  let attentionCount = 0
  const syncedAgents = new Set<string>()
  const attentionAgents = new Set<string>()

  for (const s of servers) {
    if (s.builtin) builtinCount++
    if (s.enabled) enabledCount++
    for (const t of s.targets) {
      if (t.status === "synced") syncedAgents.add(t.agent)
      if (t.status === "user_modified" || t.status === "foreign_conflict" || t.status === "error") {
        attentionCount++
        attentionAgents.add(mcpAgentLabel(t.agent))
      }
    }
  }

  const attentionList = [...attentionAgents]
  const attentionNote = attentionCount === 0
    ? "全部目标配置均保持一致"
    : attentionList.length === 1
      ? `${attentionList[0]} 有改动或冲突待确认`
      : `${attentionList.slice(0, 2).join("、")} 等 ${attentionCount} 处待确认`

  return {
    total: servers.length,
    builtinCount,
    customCount: servers.length - builtinCount,
    enabledCount,
    syncedAgentsCount: syncedAgents.size,
    attentionCount,
    attentionNote,
  }
}

export function mcpRowStatus(server: McpServerViewDto): {
  tone: "success" | "warning" | "muted" | "neutral"
  label: string
  actionLabel: "配置" | "处理"
} {
  if (server.attention_count > 0) {
    const hasModified = server.targets.some((t) => t.status === "user_modified")
    const hasForeign = server.targets.some((t) => t.status === "foreign_conflict")
    return {
      tone: "warning",
      label: hasModified ? "有手动改动" : hasForeign ? "同名冲突" : "待处理",
      actionLabel: "处理",
    }
  }
  if (!server.enabled) {
    return { tone: "muted", label: "已停用", actionLabel: "配置" }
  }
  const selected = server.targets.filter((t) => t.selected)
  if (selected.length === 0) {
    return { tone: "neutral", label: "未分发", actionLabel: "配置" }
  }
  if (server.synced_count > 0) {
    return { tone: "success", label: "已同步", actionLabel: "配置" }
  }
  return { tone: "neutral", label: "待同步", actionLabel: "配置" }
}

export function mcpTargetSummary(server: McpServerViewDto): {
  dots: string[]
  text: string
  muted: boolean
} {
  const selected = server.targets.filter((t) => t.selected)
  if (selected.length === 0) {
    return { dots: [], text: "尚未勾选目标", muted: true }
  }
  if (!server.enabled) {
    return { dots: [], text: `已记住 ${selected.length} 个目标`, muted: true }
  }
  const active = selected.filter((t) => t.status !== "incompatible")
  const list = active.length > 0 ? active : selected
  const first = mcpAgentShortLabel(list[0].agent)
  const text = list.length === 1 ? first : `${first} 等 ${list.length} 个`
  return {
    dots: list.slice(0, 3).map((t) => mcpAgentDotClass(t.agent)),
    text,
    muted: false,
  }
}

const ENV_REF_RE = /\$\{[A-Za-z_][A-Za-z0-9_]*\}/g
const SECRET_KEY_WORDS = ["key", "token", "secret", "password", "passwd", "auth", "credential", "cookie", "session"]
const RAW_TOKEN_PREFIXES = ["sk-", "ghp_", "gho_", "github_pat_", "xox", "bearer ", "aiza", "ctx7sk-"]

export function hasEnvRef(text: string): boolean {
  return /\$\{[A-Za-z_][A-Za-z0-9_]*\}/.test(text)
}

export function looksLikePlaintextSecret(key: string, value: string): boolean {
  const trimmed = value.trim()
  if (!trimmed) return false
  if (hasEnvRef(trimmed)) {
    const rest = trimmed.replace(ENV_REF_RE, "").replace(/^(Bearer|Basic)\s*/i, "").trim().toLowerCase()
    return rest.length > 0 && RAW_TOKEN_PREFIXES.some((p) => rest.startsWith(p))
  }
  const lowerKey = key.toLowerCase()
  if (SECRET_KEY_WORDS.some((w) => lowerKey.includes(w))) return true
  const lowerVal = trimmed.toLowerCase()
  return RAW_TOKEN_PREFIXES.some((p) => lowerVal.startsWith(p))
}

export function suggestEnvVarName(key: string): string {
  const upper = key.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "").toUpperCase()
  if (!upper || /^\d/.test(upper)) return `MCP_${upper || "TOKEN"}`
  if (upper === "AUTHORIZATION") return "MCP_API_KEY"
  return upper
}

export function parseArgsInput(raw: string): string[] {
  const out: string[] = []
  let current = ""
  let quote: '"' | "'" | null = null
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i]
    if (quote) {
      if (ch === quote) quote = null
      else current += ch
    } else if (ch === '"' || ch === "'") {
      quote = ch
    } else if (/\s/.test(ch)) {
      if (current) {
        out.push(current)
        current = ""
      }
    } else {
      current += ch
    }
  }
  if (current) out.push(current)
  return out
}

export function formatArgsInput(args: readonly string[]): string {
  return args.map((a) => (/\s/.test(a) ? `"${a}"` : a)).join(" ")
}
