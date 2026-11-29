import assert from "node:assert/strict"
import test from "node:test"
import { convertDraftSecretsToEnvRefs, parseMcpPaste } from "./mcpPasteParser.ts"

test("解析标准 mcpServers 包装的 JSON（含尾逗号与注释）", () => {
  const res = parseMcpPaste(`{
    // 官方 README 示例
    "mcpServers": {
      "playwright": {
        "command": "npx",
        "args": ["-y", "@playwright/mcp@latest",],
      },
    }
  }`)
  assert.equal(res.ok, true)
  if (!res.ok) return
  assert.equal(res.drafts.length, 1)
  assert.equal(res.drafts[0].name, "playwright")
  assert.equal(res.drafts[0].transport, "stdio")
  assert.equal(res.drafts[0].command, "npx")
  assert.deepEqual(res.drafts[0].args, ["-y", "@playwright/mcp@latest"])
})

test("解析缺外层花括号的具名片段与远程 HTTP + 明文检测", () => {
  const res = parseMcpPaste(`"context7": {
    "type": "http",
    "url": "https://mcp.context7.com/mcp",
    "headers": {
      "Authorization": "Bearer ctx7sk-example-token"
    }
  }`)
  assert.equal(res.ok, true)
  if (!res.ok) return
  assert.equal(res.drafts[0].name, "context7")
  assert.equal(res.drafts[0].transport, "http")
  assert.equal(res.drafts[0].url, "https://mcp.context7.com/mcp")
  assert.deepEqual(res.drafts[0].plaintextKeys, ["Authorization"])

  const fixed = convertDraftSecretsToEnvRefs(res.drafts[0])
  assert.equal(fixed.headers.Authorization, "Bearer ${MCP_API_KEY}")
  assert.deepEqual(fixed.plaintextKeys, [])
})

test("解析 OpenCode 数组命令与 {env:VAR} 语法，以及多条配置", () => {
  const res = parseMcpPaste(JSON.stringify({
    mcp: {
      postgres: {
        type: "local",
        command: ["npx", "-y", "@modelcontextprotocol/server-postgres"],
        environment: { PG_URL: "{env:LOCAL_PG_URL}" },
      },
      docs: {
        type: "remote",
        url: "https://mcp.context7.com/mcp",
        headers: { Authorization: "Bearer {env:CONTEXT7_API_KEY}" },
      },
    },
  }))
  assert.equal(res.ok, true)
  if (!res.ok) return
  assert.equal(res.drafts.length, 2)
  assert.equal(res.drafts[0].command, "npx")
  assert.deepEqual(res.drafts[0].args, ["-y", "@modelcontextprotocol/server-postgres"])
  assert.equal(res.drafts[0].env.PG_URL, "${LOCAL_PG_URL}")
  assert.equal(res.drafts[1].headers.Authorization, "Bearer ${CONTEXT7_API_KEY}")
})

test("解析匿名对象并自动推导名称", () => {
  const res = parseMcpPaste(`{"command":"npx","args":["-y","@upstash/context7-mcp"]}`)
  assert.equal(res.ok, true)
  if (!res.ok) return
  assert.equal(res.drafts[0].name, "context7")
  assert.equal(res.drafts[0].command, "npx")
})

test("解析 claude mcp add 命令行", () => {
  const res = parseMcpPaste(`claude mcp add --transport http context7 https://mcp.context7.com/mcp --header "Authorization: Bearer \${CONTEXT7_API_KEY}"`)
  assert.equal(res.ok, true)
  if (!res.ok) return
  assert.equal(res.drafts[0].name, "context7")
  assert.equal(res.drafts[0].transport, "http")
  assert.equal(res.drafts[0].url, "https://mcp.context7.com/mcp")
  assert.equal(res.drafts[0].headers.Authorization, "Bearer ${CONTEXT7_API_KEY}")
})
