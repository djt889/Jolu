import assert from "node:assert/strict"
import test from "node:test"
import { accountCardPolicy, quotaBreakdown } from "./accountCardPolicy.ts"

const auth = { kind: "auth", baseUrl: null, status: "connected", label: "浏览器授权" }
const api = { ...auth, kind: "api", baseUrl: "https://gateway.example.test/v1" }
const metadata = { subscription_status: "unknown", expires_at: null, subscription_source: "unavailable", observed_at: null, reset_credits: null }
const quota = { state: "ok", plan: null, windows: [], account: metadata }
const window = { key: "7d", window_name: "周额度", used_percent: 0, amount_text: null, remaining_text: null, resets_at: null }

test("重置卡只在来源返回对象时出现，真实零与未知次数分别保留", () => {
  assert.equal(accountCardPolicy(auth, null).resetCredits, null)
  assert.equal(accountCardPolicy(auth, { state: "failed", reason: "网络失败" }).resetCredits, null)
  assert.equal(accountCardPolicy(auth, quota).resetCredits, null)
  for (const credits of [
    { available_count: 0, applicable_available_count: 0 },
    { available_count: null, applicable_available_count: 1 },
    { available_count: 1, applicable_available_count: null },
  ]) {
    assert.deepEqual(accountCardPolicy(auth, { ...quota, account: { ...metadata, reset_credits: credits } }).resetCredits, credits)
  }
})

test("套餐只取服务响应，不把连接标签和身份来源当成套餐", () => {
  for (const label of ["浏览器授权", "本机来源", "API 服务", "Pro"]) {
    assert.equal(accountCardPolicy({ ...auth, label }, quota).plan, null)
  }
  assert.equal(accountCardPolicy(auth, { ...quota, plan: "  Pro  " }).plan, "Pro")
  assert.equal(accountCardPolicy(auth, { ...quota, plan: "  " }).plan, null)
  assert.equal(accountCardPolicy(auth, { state: "failed", reason: "失败" }).plan, null)
})

test("到期时间只展示有效日期，并保留本机记录来源", () => {
  assert.equal(accountCardPolicy(auth, quota).expiresAt, null)
  assert.equal(accountCardPolicy(auth, { ...quota, account: { ...metadata, expires_at: "invalid" } }).expiresAt, null)
  const local = accountCardPolicy(auth, { ...quota, account: { ...metadata, expires_at: "2026-10-01T00:00:00Z", subscription_source: "local_snapshot" } })
  assert.equal(local.expiresAt, "2026-10-01T00:00:00Z")
  assert.equal(local.expiryIsSnapshot, true)
  const live = accountCardPolicy(auth, { ...quota, account: { ...metadata, expires_at: "2026-10-01T00:00:00Z", subscription_source: "live" } })
  assert.equal(live.expiryIsSnapshot, false)
})

test("额度只保留实际返回窗口，不按平台补造五小时窗口", () => {
  const result = accountCardPolicy({ ...auth, platformId: "codex" }, { ...quota, windows: [window] })
  assert.deepEqual(result.windows, [window])
  assert.equal(result.showQuota, true)
  assert.equal(accountCardPolicy(auth, quota).showQuota, false)
  assert.equal(accountCardPolicy(auth, { ...quota, plan: "个人套餐已到期" }).showQuota, true)
  assert.equal(accountCardPolicy(auth, { state: "unsupported", reason: "未提供" }).showQuota, false)
  assert.equal(accountCardPolicy(auth, { state: "unauthorized", reason: "登录失效" }).showQuota, true)
})

test("余额按实际API连接及响应决定，不支持不保留占位，失败仍能说明", () => {
  const ok = { state: "ok", balance: 0, currency: "USD", used: 0 }
  assert.equal(accountCardPolicy(auth, quota, ok).showBalance, false)
  assert.equal(accountCardPolicy({ ...api, baseUrl: null }, quota, ok).showBalance, false)
  assert.equal(accountCardPolicy(api, quota, { state: "unsupported", reason: "没有钱包" }).showBalance, false)
  assert.equal(accountCardPolicy(api, quota, { state: "failed", reason: "请求失败" }).showBalance, true)
  const result = accountCardPolicy(api, quota, ok)
  assert.equal(result.showBalance, true)
  assert.equal(result.balanceAmount, 0)
  assert.equal(result.balanceCurrency, "USD")
  assert.equal(result.used, 0)
  assert.equal(accountCardPolicy(api, quota, { ...ok, used: null }).used, null)
  assert.equal(accountCardPolicy(api, quota, { state: "failed", reason: "失败" }).used, null)
})

test("刷新失败由hook保留成功响应时，卡片继续使用上次真实金额与额度", () => {
  const hookResult = { state: { state: "ok", balance: -2, currency: "USD", used: 2 }, stale: true, failure: { state: "failed", reason: "网络异常" } }
  const result = accountCardPolicy(api, { ...quota, windows: [window] }, hookResult.state)
  assert.equal(result.balanceAmount, -2)
  assert.equal(result.used, 2)
  assert.deepEqual(result.windows, [window])
})

test("背面额度：汇总窗口在前，细分只取与窗口不重复的来源范围", () => {
  const credits = { key: "credits", window_name: "积分", used_percent: 21.42, amount_text: "2141.88 / 10000.00 credits", remaining_text: "剩余 7858.12 credits", resets_at: null }
  const ranges = [
    { key: "workbuddy:package:0", name: "体验版积分", total: 8000, remaining: 5858.12, unit: "credits", unlimited: false },
    { key: "workbuddy:package:1", name: "每日奖励", total: 2000, remaining: 2000, unit: "credits", unlimited: false },
  ]
  const { totals, parts } = quotaBreakdown([credits], ranges)
  assert.deepEqual(totals.map((w) => w.key), ["credits"])
  assert.deepEqual(parts.map((p) => p.label), ["体验版积分", "每日奖励"])
  assert.equal(parts[0].remaining, "5,858.12")
  assert.equal(parts[0].unit, "credits")
  assert.equal(parts[0].total, "8,000")
  assert.equal(Math.round(parts[0].remainingPercent), 73)
  assert.equal(parts[1].remainingPercent, 100)
})

test("背面额度：与窗口同键的范围不重复列出，缺失值保持未知", () => {
  const w1 = { key: "1d", window_name: "今日免费额度", used_percent: 0, amount_text: null, remaining_text: null, resets_at: null }
  const ranges = [
    { key: "1d", name: "今日免费额度", total: 100, remaining: 100, unit: "积分", unlimited: false },
    { key: "pack", name: "只给剩余", total: null, remaining: 40, unit: "积分", unlimited: false },
    { key: "free", name: "不限量包", total: null, remaining: null, unit: "次", used: 3, unlimited: true },
    { key: "calc", name: "计算剩余", total: 10, remaining: null, used: 4, calculated_remaining: 6, unit: "次", unlimited: false },
  ]
  const { parts } = quotaBreakdown([w1], ranges)
  assert.deepEqual(parts.map((p) => p.key), ["pack", "free", "calc"])
  assert.equal(parts[0].total, null)
  assert.equal(parts[0].remainingPercent, null)
  assert.equal(parts[1].total, "不限量")
  assert.equal(parts[1].remainingPercent, null)
  assert.equal(parts[2].calculated, true)
  assert.equal(parts[2].remaining, "6")
  assert.equal(quotaBreakdown([w1], null).parts.length, 0)
})

test("背面额度：截止时间按含义措辞，来源没给就不显示", () => {
  const now = new Date(2026, 10, 30, 12, 0)
  const ranges = [
    { key: "a", name: "周期包", total: 10, remaining: 5, unit: "credits", unlimited: false, ends_at: new Date(2026, 11, 1, 0, 0).toISOString(), ends_kind: "cycle" },
    { key: "b", name: "权益包", total: 10, remaining: 5, unit: "次", unlimited: false, ends_at: new Date(2027, 0, 5, 23, 59).toISOString(), ends_kind: "validity" },
    { key: "c", name: "无时间", total: 10, remaining: 5, unit: "次", unlimited: false, used: 5 },
    { key: "d", name: "已过期", total: 10, remaining: 5, unit: "次", unlimited: false, ends_at: new Date(2026, 10, 29).toISOString(), ends_kind: "validity" },
    { key: "e", name: "缺含义", total: 10, remaining: 5, unit: "次", unlimited: false, ends_at: new Date(2026, 11, 1).toISOString() },
  ]
  const { parts } = quotaBreakdown([], ranges, now)
  assert.equal(parts[0].ends, "本周期至 12/01 00:00")
  assert.equal(parts[1].ends, "有效期至 2027-01-05 23:59")
  assert.equal(parts[2].ends, null)
  assert.equal(parts[2].used, "5")
  assert.equal(parts[3].ended, true)
  assert.equal(parts[4].ends, null)
})
