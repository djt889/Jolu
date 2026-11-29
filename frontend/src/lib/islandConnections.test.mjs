import test from "node:test"
import assert from "node:assert/strict"
import { buildIslandConnectionOptions } from "./islandConnections.ts"

const conn = (overrides) => ({
  id: "c1",
  platformId: "claude",
  kind: "auth",
  name: "主力账号",
  status: "connected",
  ...overrides,
})

test("覆盖全部平台且不生成写死的未配置占位行", () => {
  const options = buildIslandConnectionOptions([
    conn({ id: "z1", platformId: "zcode", kind: "auth", name: "主力账号" }),
    conn({ id: "g1", platformId: "gemini", kind: "api", name: "API Key" }),
  ])
  assert.equal(options.length, 2)
  assert.equal(options.some((o) => o.title.includes("未配置")), false)
  assert.equal(options.some((o) => o.platformId === "zcode"), true)
  assert.equal(options.some((o) => o.platformId === "gemini"), true)
})

test("空连接列表返回空数组而非假未配置项", () => {
  assert.deepEqual(buildIslandConnectionOptions([]), [])
})

test("可用连接优先，并保留过期或异常状态标记", () => {
  const options = buildIslandConnectionOptions([
    conn({ id: "bad", platformId: "claude", name: "旧号", status: "expired" }),
    conn({ id: "ok", platformId: "zcode", name: "新号", status: "connected" }),
  ])
  assert.equal(options[0].id, "ok")
  assert.equal(options[0].connected, true)
  assert.equal(options[0].statusLabel, null)
  assert.equal(options[1].id, "bad")
  assert.equal(options[1].connected, false)
  assert.equal(options[1].statusLabel, "已过期")
})

test("账号名已包含平台名时不重复拼接", () => {
  const options = buildIslandConnectionOptions([
    conn({ id: "c1", platformId: "claude", name: "Claude Pro" }),
    conn({ id: "c2", platformId: "zcode", name: "主力账号" }),
  ])
  assert.equal(options[0].title, "Claude Pro")
  assert.equal(options[1].title, "Zcode · 主力账号")
})
