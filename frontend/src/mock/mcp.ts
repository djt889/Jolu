import type {
  McpAgentMetaDto,
  McpAgentOutcomeDto,
  McpDiffPlanDto,
  McpImportChoiceDto,
  McpImportOutcomeDto,
  McpImportPreviewDto,
  McpOverviewDto,
  McpServerInputDto,
  McpServerViewDto,
  McpSyncOutcomeDto,
  McpTargetViewDto,
} from "@/lib/mcpApi"
import { hasEnvRef, looksLikePlaintextSecret, mcpAgentLabel, suggestEnvVarName } from "@/lib/mcpManager"

const DEMO_AGENTS: McpAgentMetaDto[] = [
  { id: "claude-code", label: "Claude Code", config_path: "~/.claude.json", config_present: true, supports_env_refs: true, supports_sse: true, note: null },
  { id: "codex", label: "Codex", config_path: "~/.codex/config.toml", config_present: true, supports_env_refs: true, supports_sse: false, note: null },
  { id: "gemini", label: "Gemini CLI", config_path: "~/.gemini/settings.json", config_present: true, supports_env_refs: true, supports_sse: true, note: null },
  { id: "opencode", label: "OpenCode", config_path: "~/.config/opencode/opencode.json", config_present: true, supports_env_refs: true, supports_sse: true, note: null },
  { id: "zcode", label: "ZCode", config_path: "~/.zcode/cli/config.json", config_present: true, supports_env_refs: false, supports_sse: true, note: null },
  { id: "qoder", label: "Qoder", config_path: "~/.qoder/settings.json", config_present: true, supports_env_refs: true, supports_sse: true, note: "写入的是 Qoder CLI 的配置（qodercli / qoderclicn）" },
  { id: "qoder-cn", label: "Qoder CN", config_path: "~/.qoder-cn/settings.json", config_present: false, supports_env_refs: true, supports_sse: true, note: "写入的是 Qoder CLI 的配置（qodercli / qoderclicn）" },
  { id: "workbuddy", label: "WorkBuddy", config_path: "~/.workbuddy/mcp.json", config_present: true, supports_env_refs: true, supports_sse: true, note: "WorkBuddy 只连接批准过的 server：装好后在 WorkBuddy 的 MCP 设置里打开一次" },
]

function buildTargets(
  selected: string[],
  enabled: boolean,
  usesEnvRefs: boolean,
  transport: "stdio" | "http" | "sse",
  overrides: Record<string, { status: McpTargetViewDto["status"]; detail: string }> = {},
): McpTargetViewDto[] {
  const set = new Set(selected)
  return DEMO_AGENTS.map((a) => {
    const isSel = set.has(a.id)
    const envBlocked = usesEnvRefs && !a.supports_env_refs
    const sseBlocked = transport === "sse" && !a.supports_sse
    const ov = overrides[a.id]
    if (ov) {
      return { agent: a.id, selected: isSel, status: ov.status, detail: ov.detail, path: a.config_path, env_ref_blocked: envBlocked, transport_blocked: sseBlocked }
    }
    if (!isSel) {
      return { agent: a.id, selected: false, status: "unselected", detail: null, path: a.config_path, env_ref_blocked: envBlocked, transport_blocked: sseBlocked }
    }
    if (envBlocked) {
      return { agent: a.id, selected: true, status: "incompatible", detail: "ZCode 配置文件不支持环境变量引用，为防写入明文已禁止下发", path: a.config_path, env_ref_blocked: true, transport_blocked: sseBlocked }
    }
    if (sseBlocked) {
      return { agent: a.id, selected: true, status: "incompatible", detail: "Codex 不支持 SSE 传输方式", path: a.config_path, env_ref_blocked: envBlocked, transport_blocked: true }
    }
    if (!enabled) {
      return { agent: a.id, selected: true, status: "disabled_preserved", detail: "已停用，重新启用后自动恢复同步", path: a.config_path, env_ref_blocked: false, transport_blocked: false }
    }
    return { agent: a.id, selected: true, status: "synced", detail: null, path: a.config_path, env_ref_blocked: false, transport_blocked: false }
  })
}

function hydrate(server: Omit<McpServerViewDto, "synced_count" | "attention_count">): McpServerViewDto {
  const synced_count = server.targets.filter((t) => t.status === "synced").length
  const attention_count = server.targets.filter((t) => t.status === "user_modified" || t.status === "foreign_conflict" || t.status === "error").length
  return { ...server, synced_count, attention_count }
}

function initialServers(): McpServerViewDto[] {
  return [
    hydrate({
      name: "jolu-search",
      transport: "stdio",
      command: "C:\\Users\\demo\\AppData\\Local\\Jolu\\jolu.exe",
      args: ["--mcp-search"],
      cwd: "",
      env: {},
      url: "",
      headers: {},
      enabled: true,
      note: "Jolu 内置免费联网搜索，开箱即用",
      source: "builtin",
      updated_ms: Date.now() - 86_400_000,
      builtin: true,
      uses_env_refs: false,
      targets: buildTargets(["claude-code", "codex", "opencode", "gemini"], true, false, "stdio"),
    }),
    hydrate({
      name: "context7",
      transport: "http",
      command: "",
      args: [],
      cwd: "",
      env: {},
      url: "https://mcp.context7.com/mcp",
      headers: { Authorization: "Bearer ${CONTEXT7_API_KEY}" },
      enabled: true,
      note: "实时拉取第三方库最新官方文档",
      source: "jolu",
      updated_ms: Date.now() - 3_600_000,
      builtin: false,
      uses_env_refs: true,
      targets: buildTargets(["claude-code", "codex", "gemini", "opencode", "workbuddy"], true, true, "http"),
    }),
    hydrate({
      name: "postgres-readonly",
      transport: "stdio",
      command: "npx",
      args: ["-y", "@modelcontextprotocol/server-postgres"],
      cwd: "",
      env: { POSTGRES_URL: "${LOCAL_PG_URL}" },
      url: "",
      headers: {},
      enabled: true,
      note: "本地开发库只读查询与结构检查",
      source: "jolu",
      updated_ms: Date.now() - 7_200_000,
      builtin: false,
      uses_env_refs: true,
      targets: buildTargets(["claude-code", "codex", "opencode"], true, true, "stdio", {
        codex: { status: "user_modified", detail: "本机配置中的该条目已被手动修改，自动同步会跳过以防覆盖" },
      }),
    }),
    hydrate({
      name: "filesystem-docs",
      transport: "stdio",
      command: "npx",
      args: ["-y", "@modelcontextprotocol/server-filesystem", "D:/develop/Jolu/docs"],
      cwd: "",
      env: {},
      url: "",
      headers: {},
      enabled: false,
      note: "只读挂载工作区 docs 文档目录",
      source: "jolu",
      updated_ms: Date.now() - 172_800_000,
      builtin: false,
      uses_env_refs: false,
      targets: buildTargets(["claude-code", "gemini"], false, false, "stdio"),
    }),
  ]
}

let serversState: McpServerViewDto[] = initialServers()

function usesEnv(input: Pick<McpServerInputDto, "env" | "headers" | "args" | "url">): boolean {
  return (
    Object.values(input.env).some(hasEnvRef) ||
    Object.values(input.headers).some(hasEnvRef) ||
    input.args.some(hasEnvRef) ||
    hasEnvRef(input.url)
  )
}

export function demoMcpOverview(): McpOverviewDto {
  return {
    servers: serversState.map((s) => ({ ...s, targets: s.targets.map((t) => ({ ...t })) })),
    agents: DEMO_AGENTS,
    backup_dir: "~/AppData/Roaming/com.jolu.app/gateway-backups",
  }
}

export function demoMcpPreviewDiff(input: McpServerInputDto): McpDiffPlanDto {
  const name = input.name.trim() || "new-mcp"
  const envUsed = usesEnv(input)
  const changes: McpDiffPlanDto["changes"] = []
  const skipped: McpDiffPlanDto["skipped"] = []
  const selected = new Set(input.targets)

  for (const agent of DEMO_AGENTS) {
    if (!selected.has(agent.id)) continue
    if (envUsed && !agent.supports_env_refs) {
      skipped.push({ agent: agent.id, action: "incompatible", reason: "ZCode 配置文件不支持环境变量引用，为防写入明文已禁止下发", diff: null })
      continue
    }
    if (input.transport === "sse" && !agent.supports_sse) {
      skipped.push({ agent: agent.id, action: "incompatible", reason: "Codex 不支持 SSE 传输方式", diff: null })
      continue
    }
    if (!input.enabled) {
      changes.push({
        agent: agent.id,
        action: "remove",
        reason: null,
        diff: {
          path: agent.config_path,
          existed: true,
          keys: 1,
          lines: [{ op: "-", text: `  "${name}": { ... }` }],
        },
      })
      continue
    }
    const lines = agent.id === "codex"
      ? [
          { op: "+" as const, text: `[mcp_servers.${name}]` },
          ...(input.transport === "stdio"
            ? [
                { op: "+" as const, text: `command = ${JSON.stringify(input.command || "npx")}` },
                { op: "+" as const, text: `args = ${JSON.stringify(input.args)}` },
              ]
            : [
                { op: "+" as const, text: `url = ${JSON.stringify(input.url)}` },
                ...(Object.entries(input.headers).map(([k, v]) => ({
                  op: "+" as const,
                  text: k.toLowerCase() === "authorization" && /\$\{([A-Za-z0-9_]+)\}/.test(v)
                    ? `bearer_token_env_var = "${v.match(/\$\{([A-Za-z0-9_]+)\}/)?.[1] ?? "MCP_API_KEY"}"`
                    : `${k} = ${JSON.stringify(v)}`,
                }))),
              ]),
        ]
      : [
          { op: " " as const, text: `  "${agent.id === "opencode" ? "mcp" : agent.id === "zcode" ? "mcp.servers" : "mcpServers"}": {` },
          { op: "+" as const, text: `    "${name}": {` },
          { op: "+" as const, text: `      "type": "${agent.id === "opencode" ? (input.transport === "stdio" ? "local" : "remote") : input.transport}",` },
          ...(input.transport === "stdio"
            ? [{ op: "+" as const, text: `      "command": ${JSON.stringify(input.command)}, "args": ${JSON.stringify(input.args)}` }]
            : [{ op: "+" as const, text: `      "url": ${JSON.stringify(input.url)}` }]),
          { op: "+" as const, text: "    }" },
          { op: " " as const, text: "  }" },
        ]
    changes.push({
      agent: agent.id,
      action: "update",
      reason: null,
      diff: { path: agent.config_path, existed: agent.config_present, keys: lines.filter((l) => l.op === "+").length, lines },
    })
  }
  return { server_name: name, changes, skipped, write_count: changes.length }
}

export function demoMcpSave(input: McpServerInputDto): McpSyncOutcomeDto {
  for (const [k, v] of Object.entries(input.env)) {
    if (looksLikePlaintextSecret(k, v)) throw new Error(`环境变量「${k}」包含明文密钥，请改用 \${${suggestEnvVarName(k)}} 环境变量引用`)
  }
  for (const [k, v] of Object.entries(input.headers)) {
    if (looksLikePlaintextSecret(k, v)) throw new Error(`请求头「${k}」包含明文密钥，请改用 \${${suggestEnvVarName(k)}} 环境变量引用`)
  }
  const existing = serversState.find((s) => s.name === input.name)
  const envUsed = usesEnv(input)
  const preservedOverrides: Record<string, { status: McpTargetViewDto["status"]; detail: string }> = {}
  if (existing) {
    for (const t of existing.targets) {
      if (t.status === "user_modified" && !(input.force_agents ?? []).includes(t.agent)) {
        preservedOverrides[t.agent] = { status: "user_modified", detail: t.detail ?? "已手动修改" }
      }
    }
  }
  const next = hydrate({
    name: input.name.trim(),
    transport: existing?.builtin ? existing.transport : input.transport,
    command: existing?.builtin ? existing.command : input.command.trim(),
    args: existing?.builtin ? existing.args : input.args,
    cwd: existing?.builtin ? existing.cwd : input.cwd.trim(),
    env: existing?.builtin ? existing.env : input.env,
    url: existing?.builtin ? existing.url : input.url.trim(),
    headers: existing?.builtin ? existing.headers : input.headers,
    enabled: input.enabled,
    note: input.note.trim() || existing?.note || "",
    source: existing?.source ?? "jolu",
    updated_ms: Date.now(),
    builtin: existing?.builtin ?? false,
    uses_env_refs: existing?.builtin ? false : envUsed,
    targets: buildTargets(input.targets, input.enabled, existing?.builtin ? false : envUsed, existing?.builtin ? "stdio" : input.transport, preservedOverrides),
  })
  serversState = existing
    ? serversState.map((s) => (s.name === next.name ? next : s))
    : [...serversState, next]
  return { server: next, outcomes: input.targets.map((a) => ({ agent: a, status: "update", message: null })) }
}

export function demoMcpSetEnabled(name: string, enabled: boolean): McpSyncOutcomeDto {
  const existing = serversState.find((s) => s.name === name)
  if (!existing) throw new Error(`未找到 ${name}`)
  const selected = existing.targets.filter((t) => t.selected).map((t) => t.agent)
  const preserved: Record<string, { status: McpTargetViewDto["status"]; detail: string }> = {}
  for (const t of existing.targets) {
    if (t.status === "user_modified") preserved[t.agent] = { status: "user_modified", detail: t.detail ?? "已手动修改" }
  }
  const next = hydrate({
    ...existing,
    enabled,
    updated_ms: Date.now(),
    targets: buildTargets(selected, enabled, existing.uses_env_refs, existing.transport, preserved),
  })
  serversState = serversState.map((s) => (s.name === name ? next : s))
  return { server: next, outcomes: selected.map((a) => ({ agent: a, status: enabled ? "update" : "removed", message: null })) }
}

export function demoMcpDelete(name: string): McpAgentOutcomeDto[] {
  const existing = serversState.find((s) => s.name === name)
  if (existing?.builtin) throw new Error("内置条目 jolu-search 不可删除")
  serversState = serversState.filter((s) => s.name !== name)
  return [{ agent: "claude-code", status: "removed", message: null }]
}

export function demoMcpResolveTarget(name: string, agent: string, action: "overwrite" | "release"): McpSyncOutcomeDto {
  const existing = serversState.find((s) => s.name === name)
  if (!existing) throw new Error(`未找到 ${name}`)
  const nextTargets = existing.targets.map((t) => {
    if (t.agent !== agent) return t
    if (action === "overwrite") return { ...t, selected: true, status: "synced" as const, detail: null }
    return { ...t, selected: false, status: "unselected" as const, detail: null }
  })
  const next = hydrate({ ...existing, targets: nextTargets })
  serversState = serversState.map((s) => (s.name === name ? next : s))
  return { server: next, outcomes: [{ agent, status: action === "overwrite" ? "update" : "released", message: null }] }
}

export function demoMcpImportScan(): McpImportPreviewDto {
  const names = new Set(serversState.map((s) => s.name))
  return {
    scanned_agents: 8,
    failures: [],
    candidates: [
      {
        id: "playwright",
        name: "playwright",
        transport: "stdio",
        command: "npx",
        args: ["-y", "@playwright/mcp@latest"],
        cwd: "",
        url: "",
        env_refs: {},
        header_refs: {},
        plaintext_env_keys: [],
        plaintext_header_keys: [],
        sources: [{ agent: "claude-code", path: "~/.claude.json", ownership: "external" }],
        status: names.has("playwright") ? "exists_same" : "new",
        conflict_reason: null,
        already_in_library: names.has("playwright"),
      },
      {
        id: "memory-graph",
        name: "memory-graph",
        transport: "stdio",
        command: "npx",
        args: ["-y", "@modelcontextprotocol/server-memory"],
        cwd: "",
        url: "",
        env_refs: {},
        header_refs: {},
        plaintext_env_keys: [],
        plaintext_header_keys: [],
        sources: [
          { agent: "claude-code", path: "~/.claude.json", ownership: "external" },
          { agent: "gemini", path: "~/.gemini/settings.json", ownership: "external" },
        ],
        status: names.has("memory-graph") ? "exists_same" : "merged",
        conflict_reason: null,
        already_in_library: names.has("memory-graph"),
      },
      {
        id: "github#1",
        name: "github",
        transport: "stdio",
        command: "npx",
        args: ["-y", "@modelcontextprotocol/server-github"],
        cwd: "",
        url: "",
        env_refs: {},
        header_refs: {},
        plaintext_env_keys: ["GITHUB_PERSONAL_ACCESS_TOKEN"],
        plaintext_header_keys: [],
        sources: [{ agent: "claude-code", path: "~/.claude.json", ownership: "external" }],
        status: "plaintext",
        conflict_reason: "检测到明文密钥，需转为 ${ENV_VAR} 环境变量引用后再导入",
        already_in_library: names.has("github"),
      },
    ],
  }
}

export function demoMcpImportApply(choices: McpImportChoiceDto[]): McpImportOutcomeDto {
  const preview = demoMcpImportScan()
  const imported: string[] = []
  const skipped: [string, string][] = []
  for (const ch of choices) {
    const cand = preview.candidates.find((c) => c.id === ch.candidate_id)
    if (!cand) {
      skipped.push([ch.candidate_id, "未找到候选项"])
      continue
    }
    const targetName = ch.target_name?.trim() || cand.name
    if (serversState.some((s) => s.name === targetName)) {
      skipped.push([targetName, "库中已存在同名条目"])
      continue
    }
    const hasPt = cand.plaintext_env_keys.length > 0 || cand.plaintext_header_keys.length > 0
    if (hasPt && !ch.convert_secrets_to_env_refs) {
      skipped.push([targetName, "含明文密钥，需先转为环境变量引用"])
      continue
    }
    const env = { ...cand.env_refs }
    if (ch.convert_secrets_to_env_refs) {
      for (const k of cand.plaintext_env_keys) env[k] = `\${${suggestEnvVarName(k)}}`
    }
    const envUsed = Object.values(env).some(hasEnvRef)
    serversState = [
      ...serversState,
      hydrate({
        name: targetName,
        transport: cand.transport,
        command: cand.command,
        args: cand.args,
        cwd: cand.cwd,
        env,
        url: cand.url,
        headers: { ...cand.header_refs },
        enabled: true,
        note: `从 ${cand.sources.map((s) => mcpAgentLabel(s.agent)).join(" / ")} 导入`,
        source: `imported:${cand.sources.map((s) => s.agent).join(",")}`,
        updated_ms: Date.now(),
        builtin: false,
        uses_env_refs: envUsed,
        targets: buildTargets([], true, envUsed, cand.transport),
      }),
    ]
    imported.push(targetName)
  }
  return { imported, skipped }
}
