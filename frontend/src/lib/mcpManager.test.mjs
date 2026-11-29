import assert from "node:assert/strict"
import test from "node:test"
import {
  EMPTY_MCP_FILTERS,
  filterMcpServers,
  formatArgsInput,
  hasEnvRef,
  looksLikePlaintextSecret,
  mcpRowStatus,
  mcpStats,
  mcpTargetSummary,
  parseArgsInput,
  suggestEnvVarName,
} from "./mcpManager.ts"

const sampleServers = [
  {
    name: "jolu-search",
    transport: "stdio",
    command: "C:\\jolu\\jolu.exe",
    args: ["--mcp-search"],
    cwd: "",
    env: {},
    url: "",
    headers: {},
    enabled: true,
    note: "内置免费搜索",
    source: "builtin",
    updated_ms: 1,
    builtin: true,
    uses_env_refs: false,
    targets: [
      { agent: "claude-code", selected: true, status: "synced", detail: null, path: "~/.claude.json", env_ref_blocked: false, transport_blocked: false },
      { agent: "codex", selected: true, status: "synced", detail: null, path: "~/.codex/config.toml", env_ref_blocked: false, transport_blocked: false },
    ],
    synced_count: 2,
    attention_count: 0,
  },
  {
    name: "postgres-readonly",
    transport: "stdio",
    command: "npx",
    args: ["-y", "pg-mcp"],
    cwd: "",
    env: { PG_URL: "${LOCAL_PG_URL}" },
    url: "",
    headers: {},
    enabled: true,
    note: "只读数据库",
    source: "jolu",
    updated_ms: 2,
    builtin: false,
    uses_env_refs: true,
    targets: [
      { agent: "claude-code", selected: true, status: "synced", detail: null, path: "~/.claude.json", env_ref_blocked: false, transport_blocked: false },
      { agent: "codex", selected: true, status: "user_modified", detail: "已手动修改", path: "~/.codex/config.toml", env_ref_blocked: false, transport_blocked: false },
    ],
    synced_count: 1,
    attention_count: 1,
  },
  {
    name: "filesystem-docs",
    transport: "stdio",
    command: "npx",
    args: ["-y", "fs-mcp"],
    cwd: "",
    env: {},
    url: "",
    headers: {},
    enabled: false,
    note: "文档目录",
    source: "jolu",
    updated_ms: 3,
    builtin: false,
    uses_env_refs: false,
    targets: [
      { agent: "claude-code", selected: true, status: "disabled_preserved", detail: null, path: "~/.claude.json", env_ref_blocked: false, transport_blocked: false },
      { agent: "gemini", selected: true, status: "disabled_preserved", detail: null, path: "~/.gemini/settings.json", env_ref_blocked: false, transport_blocked: false },
    ],
    synced_count: 0,
    attention_count: 0,
  },
]

test("汇总统计与行状态计算准确", () => {
  const stats = mcpStats(sampleServers)
  assert.equal(stats.total, 3)
  assert.equal(stats.builtinCount, 1)
  assert.equal(stats.customCount, 2)
  assert.equal(stats.enabledCount, 2)
  assert.equal(stats.syncedAgentsCount, 2)
  assert.equal(stats.attentionCount, 1)
  assert.match(stats.attentionNote, /Codex/)

  assert.equal(mcpRowStatus(sampleServers[0]).label, "已同步")
  assert.equal(mcpRowStatus(sampleServers[1]).label, "有手动改动")
  assert.equal(mcpRowStatus(sampleServers[1]).actionLabel, "处理")
  assert.equal(mcpRowStatus(sampleServers[2]).label, "已停用")
  assert.equal(mcpTargetSummary(sampleServers[2]).text, "已记住 2 个目标")
})

test("筛选支持 Agent、方式与关键词组合", () => {
  assert.equal(filterMcpServers(sampleServers, { ...EMPTY_MCP_FILTERS, transport: "builtin" }).length, 1)
  assert.equal(filterMcpServers(sampleServers, { ...EMPTY_MCP_FILTERS, agent: "gemini" }).length, 1)
  assert.equal(filterMcpServers(sampleServers, { ...EMPTY_MCP_FILTERS, search: "数据库" }).length, 1)
})

test("明文密钥与环境变量引用校验一致", () => {
  assert.equal(hasEnvRef("Bearer ${CONTEXT7_API_KEY}"), true)
  assert.equal(looksLikePlaintextSecret("Authorization", "Bearer ${CONTEXT7_API_KEY}"), false)
  assert.equal(looksLikePlaintextSecret("Authorization", "Bearer sk-1234567890"), true)
  assert.equal(looksLikePlaintextSecret("GITHUB_TOKEN", "ghp_secret123"), true)
  assert.equal(looksLikePlaintextSecret("NODE_ENV", "production"), false)
  assert.equal(suggestEnvVarName("Authorization"), "MCP_API_KEY")
  assert.equal(suggestEnvVarName("github-token"), "GITHUB_TOKEN")
})

test("命令行参数解析与格式化支持含空格引号", () => {
  const parsed = parseArgsInput('-y "@modelcontextprotocol/server" "D:/My Docs/docs"')
  assert.deepEqual(parsed, ["-y", "@modelcontextprotocol/server", "D:/My Docs/docs"])
  assert.equal(formatArgsInput(parsed), '-y @modelcontextprotocol/server "D:/My Docs/docs"')
})
