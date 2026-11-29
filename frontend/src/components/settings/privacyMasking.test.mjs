import test from "node:test"
import assert from "node:assert/strict"
import {
  PRIVACY_MASKING_KINDS,
  PERSONAL_CATEGORIES,
  actionOf,
  byLabel,
  categoryOn,
  effectivePrivacyConfig,
  hitSides,
  isLocalOrLanUrl,
  isPrivacyActive,
  kindName,
  maskingDisplay,
  normalizeKind,
  parseAllow,
  parseWords,
  recordSummary,
  sanitizeRuleKind,
  validateCustomRule,
  withAction,
} from "./privacyMasking.ts"

test("maskingDisplay 与旧配置向后兼容", () => {
  assert.equal(maskingDisplay(false, null), false)
  assert.equal(maskingDisplay(false, true), true)
  assert.equal(maskingDisplay(true, false), false)

  const legacy = effectivePrivacyConfig({ privacy_masking: true, privacy_actions: { APIKEY: "block", CARD: "warn" } })
  assert.equal(legacy.secrets, true)
  assert.equal(legacy.personal, true)
  assert.equal(legacy.actions.API_KEY, "block")
  assert.equal(legacy.actions.BANK_CARD, "warn")
  assert.equal(isPrivacyActive(legacy), true)

  const split = effectivePrivacyConfig({ privacy_masking: true, privacy_secrets: true, privacy_personal: false, privacy_shape: true })
  assert.equal(split.secrets, true)
  assert.equal(split.personal, false)
  assert.equal(split.shape, true)

  const off = effectivePrivacyConfig({})
  assert.equal(isPrivacyActive(off), false)
})

test("10 项个人数据默认开关与覆盖", () => {
  assert.equal(PERSONAL_CATEGORIES.length, 10)
  const cfg = { personal: true, kinds: { home: true, ssn: false } }
  assert.equal(categoryOn(cfg, "ssn"), false)
  assert.equal(categoryOn(cfg, "iban"), true)
  assert.equal(categoryOn(cfg, "home"), true)
  assert.equal(categoryOn(cfg, "ip"), false)
  assert.equal(categoryOn({ personal: false, kinds: { home: true } }, "home"), false)
})

test("动作读写与旧名归一化", () => {
  assert.equal(normalizeKind("APIKEY"), "API_KEY")
  assert.equal(normalizeKind("PRIVATEKEY"), "PRIVATE_KEY")
  assert.equal(normalizeKind("CARD"), "BANK_CARD")
  assert.equal(normalizeKind("IDCARD"), "ID_CARD")

  assert.equal(actionOf(undefined, "EMAIL"), "mask")
  assert.equal(actionOf({ EMAIL: "warn" }, "EMAIL"), "warn")
  assert.equal(actionOf({ EMAIL: "block" }, "EMAIL"), "block")
  assert.deepEqual(withAction({ EMAIL: "warn" }, "EMAIL", "mask"), {})
  assert.deepEqual(withAction({ EMAIL: "warn" }, "APIKEY", "block"), { EMAIL: "warn", API_KEY: "block" })
  assert.ok(PRIVACY_MASKING_KINDS.some((k) => k.kind === "PHONE"))
  assert.equal(kindName("PHONE"), "手机号")
  assert.equal(byLabel("yours"), "自定义规则")
})

test("自定义词、豁免清单与自定义规则校验", () => {
  assert.deepEqual(parseAllow("a@b.com\nA@B.COM，test-key, , "), ["a@b.com", "test-key"])
  assert.deepEqual(parseWords("Nightjar, nightjar\nA\n1990-05-12", true), ["Nightjar", "1990-05-12"])
  assert.deepEqual(parseWords("Nightjar, nightjar", false), ["Nightjar", "nightjar"])

  assert.equal(sanitizeRuleKind("my-relay key"), "MY_RELAY_KEY")
  assert.equal(sanitizeRuleKind("123"), "CUSTOM_123")
  assert.equal(sanitizeRuleKind("  "), "CUSTOM")

  assert.equal(validateCustomRule({ kind: "K", prefix: "oc_sk_", regex: "" }), null)
  assert.ok(validateCustomRule({ kind: "K", prefix: "ab", regex: "" }))
  assert.ok(validateCustomRule({ kind: "K", prefix: "abc", regex: "\\d+" }))
  assert.ok(validateCustomRule({ kind: "K", prefix: "", regex: "" }))
})

test("本地/局域网地址判定", () => {
  for (const ok of [
    "http://localhost:11434/v1",
    "http://127.0.0.1:1234/v1",
    "http://[::1]:11434/v1",
    "http://192.168.1.20:8000/v1",
    "http://10.0.0.5:8080",
    "http://172.16.4.1:8080",
    "http://mac.local:11434",
  ]) {
    assert.equal(isLocalOrLanUrl(ok), true, ok)
  }
  for (const no of [null, "", "https://api.openai.com/v1", "https://api.anthropic.com", "http://8.8.8.8/v1", "http://172.32.0.1/v1"]) {
    assert.equal(isLocalOrLanUrl(no), false, String(no))
  }
})

test("脱敏记录摘要与对照文本", () => {
  const hit = {
    kind: "API_KEY",
    action: "mask",
    by: "rule",
    length: 28,
    preview: "sk-a…",
    placeholder: "{{API_KEY_k3v9x2mq}}",
    left: "key=",
    right: " end",
  }
  assert.deepEqual(hitSides(hit), {
    before: "key=【sk-a…（28 字）】 end",
    after: "key={{API_KEY_k3v9x2mq}} end",
  })
  assert.equal(
    recordSummary({ id: 1, at_ms: 1, entry: "chat", blocked: false, masked: 2, warned: 1, restored: 2, hits: [hit] }),
    "遮住 2 处 · 只记录 1 处 · 回填 2 处",
  )
  assert.equal(
    recordSummary({ id: 2, at_ms: 1, entry: "chat", blocked: true, masked: 0, hits: [] }),
    "已拦下，没有发出",
  )
})
