/**
 * 隐私脱敏（P0 + P1）纯逻辑：配置归一化、10 项个人数据子项、自定义规则校验、
 * 本地/局域网地址判定、命中来源标签与记录对照格式化。
 */

export type MaskAction = "mask" | "warn" | "block"

export interface PrivacyCustomRule {
  kind: string
  prefix: string
  regex: string
}

export interface PrivacyConfigInput {
  secrets: boolean
  shape: boolean
  personal: boolean
  kinds: Record<string, boolean>
  words: string[]
  words_any_case: boolean
  words_whole: boolean
  rules: PrivacyCustomRule[]
  actions: Record<string, string>
  allow: string[]
}

export interface PrivacyPreviewHit {
  kind: string
  by: string
  action: MaskAction
  length: number
  preview: string
  placeholder: string | null
}

export interface PrivacyPreviewDto {
  masked_text: string
  hits: PrivacyPreviewHit[]
  masked: number
  warned: number
  blocked: string[]
  demo_mode: boolean
}

export interface MaskHitDto {
  kind: string
  action: MaskAction
  by?: string
  length: number
  preview: string
  placeholder: string | null
  left: string
  right: string
}

export interface MaskRecordDto {
  id: number
  at_ms: number
  entry: string
  agent?: string | null
  source?: string | null
  model?: string | null
  blocked: boolean
  masked: number
  warned?: number
  restored?: number
  took_us?: number
  hits: MaskHitDto[]
}

export interface MaskingKind {
  kind: string
  name: string
  hint: string
  group: "secret" | "personal" | "word"
}

export interface PersonalCategoryMeta {
  id: string
  name: string
  hint: string
  defaultOn: boolean
}

export const MASKING_PLACEHOLDER_SAMPLE = "{{API_KEY_k3v9x2mq}}"

/** 10 项可单独开关的个人数据子项（需开启「脱敏个人信息」后生效）。 */
export const PERSONAL_CATEGORIES: readonly PersonalCategoryMeta[] = [
  { id: "ssn", name: "美国社安号（SSN）", hint: "有效号段的 XXX-XX-XXXX", defaultOn: true },
  { id: "passport", name: "护照号", hint: "passport / 护照 / パスポート 后的 6–9 位", defaultOn: true },
  { id: "iban", name: "国际银行账号（IBAN）", hint: "通过 Mod-97 与国家长度校验的账号", defaultOn: true },
  { id: "birthday", name: "生日", hint: "birthday / DOB / 生日 后的历史日期（早于今年）", defaultOn: true },
  { id: "mac", name: "MAC 地址", hint: "网卡硬件地址（排除全 0 / 全 F）", defaultOn: true },
  { id: "serial", name: "设备序列号", hint: "S/N / Serial / 序列号 后的编号", defaultOn: true },
  { id: "home", name: "家目录用户名", hint: "/Users/<name>、C:\\Users\\<name>；Agent 每次请求都会带，默认关", defaultOn: false },
  { id: "userhost", name: "用户名与主机名", hint: "ssh/scp 的 user@host 与 HostName 行；默认关", defaultOn: false },
  { id: "ip", name: "公网 IP 地址", hint: "仅公网单播 IP（保留内网/本地/DNS/版本号）；默认关", defaultOn: false },
  { id: "bucket", name: "云存储桶", hint: "s3://、gs://、oss://、cos:// 等桶名；默认关", defaultOn: false },
]

/** 内置可配置处理方式的种类（与后端 config::BUILTIN_KINDS 一一对应）。 */
export const PRIVACY_MASKING_KINDS: readonly MaskingKind[] = [
  { kind: "API_KEY", name: "API Key", hint: "sk-、ghp_、AKIA、xai-、中转站 _sk_ 等前缀密钥", group: "secret" },
  { kind: "PRIVATE_KEY", name: "私钥", hint: "-----BEGIN … PRIVATE KEY----- 块", group: "secret" },
  { kind: "TOKEN", name: "令牌（JWT / Bearer）", hint: "JWT 三段式、Bearer 令牌与 token= 键值", group: "secret" },
  { kind: "PASSWORD", name: "密码", hint: "URL 连接串密码、password= 与中文口语密码", group: "secret" },
  { kind: "SECRET", name: "凭证与密钥字段", hint: ".env / 配置里的 secret / credential / 独立 key", group: "secret" },
  { kind: "TERM", name: "自定义脱敏词", hint: "手动填写的项目代号、人名或日期变体", group: "word" },
  { kind: "EMAIL", name: "邮箱", hint: "邮箱地址（自动排除 git@、noreply 与文件名）", group: "personal" },
  { kind: "PHONE", name: "手机号", hint: "中国大陆手机号", group: "personal" },
  { kind: "ID_CARD", name: "身份证号", hint: "通过校验位的 18 位身份证号", group: "personal" },
  { kind: "BANK_CARD", name: "银行卡号", hint: "通过 Luhn 校验的卡号", group: "personal" },
  { kind: "SSN", name: "美国社安号", hint: "美国 SSN", group: "personal" },
  { kind: "PASSPORT", name: "护照号", hint: "带标签的护照号", group: "personal" },
  { kind: "IBAN", name: "IBAN 账号", hint: "国际银行账号", group: "personal" },
  { kind: "BIRTHDAY", name: "生日", hint: "带标签的历史出生日期", group: "personal" },
  { kind: "MAC", name: "MAC 地址", hint: "网卡 MAC 地址", group: "personal" },
  { kind: "SERIAL", name: "序列号", hint: "设备序列号", group: "personal" },
  { kind: "USERNAME", name: "用户名", hint: "家目录或 ssh 中的用户名", group: "personal" },
  { kind: "HOSTNAME", name: "主机名", hint: "ssh 或配置里的主机名", group: "personal" },
  { kind: "IP", name: "公网 IP", hint: "公网单播 IPv4 / IPv6", group: "personal" },
  { kind: "BUCKET", name: "云存储桶", hint: "S3 / OSS / COS / GS 桶名", group: "personal" },
]

export const MASK_ACTIONS: readonly { value: MaskAction; label: string }[] = [
  { value: "mask", label: "遮住" },
  { value: "warn", label: "只记录" },
  { value: "block", label: "拦下" },
]

/** 旧版 Kind 名称归一化 */
export function normalizeKind(kind: string): string {
  const upper = kind.trim().toUpperCase()
  if (upper === "APIKEY") return "API_KEY"
  if (upper === "PRIVATEKEY") return "PRIVATE_KEY"
  if (upper === "CARD") return "BANK_CARD"
  if (upper === "IDCARD") return "ID_CARD"
  return upper
}

/** 开关显示值：点了还没保存成功时显示目标态，保存失败回滚到后端保存值 */
export function maskingDisplay(saved: boolean, applied: boolean | null): boolean {
  return applied ?? saved
}

/** 从 AppSettings 推导完整脱敏配置（兼容旧版只存了 `privacy_masking: true` 的配置）。 */
export function effectivePrivacyConfig(settings: {
  privacy_masking?: boolean
  privacy_secrets?: boolean
  privacy_shape?: boolean
  privacy_personal?: boolean
  privacy_kinds?: Record<string, boolean>
  privacy_words?: string[]
  privacy_words_any_case?: boolean
  privacy_words_whole?: boolean
  privacy_rules?: PrivacyCustomRule[]
  privacy_actions?: Record<string, string>
  privacy_allow?: string[]
}): PrivacyConfigInput {
  const words = settings.privacy_words ?? []
  const legacyOn = Boolean(settings.privacy_masking) && !settings.privacy_secrets && !settings.privacy_personal && words.length === 0
  const secrets = Boolean(settings.privacy_secrets) || legacyOn
  const personal = Boolean(settings.privacy_personal) || legacyOn
  const actions: Record<string, string> = {}
  for (const [k, v] of Object.entries(settings.privacy_actions ?? {})) {
    const norm = normalizeKind(k)
    if (v === "warn" || v === "block") actions[norm] = v
  }
  return {
    secrets,
    shape: Boolean(settings.privacy_shape) && secrets,
    personal,
    kinds: { ...(settings.privacy_kinds ?? {}) },
    words: [...words],
    words_any_case: Boolean(settings.privacy_words_any_case),
    words_whole: Boolean(settings.privacy_words_whole),
    rules: (settings.privacy_rules ?? []).map((r) => ({ ...r })),
    actions,
    allow: [...(settings.privacy_allow ?? [])],
  }
}

export function isPrivacyActive(cfg: Pick<PrivacyConfigInput, "secrets" | "personal" | "words">): boolean {
  return cfg.secrets || cfg.personal || cfg.words.length > 0
}

export function categoryOn(cfg: Pick<PrivacyConfigInput, "personal" | "kinds">, id: string): boolean {
  if (!cfg.personal) return false
  if (id in cfg.kinds) return Boolean(cfg.kinds[id])
  return PERSONAL_CATEGORIES.find((c) => c.id === id)?.defaultOn ?? false
}

export function actionOf(actions: Record<string, string> | undefined, kind: string): MaskAction {
  const norm = normalizeKind(kind)
  const action = actions?.[norm] ?? actions?.[kind]
  return action === "warn" || action === "block" ? action : "mask"
}

export function withAction(actions: Record<string, string> | undefined, kind: string, action: MaskAction): Record<string, string> {
  const norm = normalizeKind(kind)
  const next: Record<string, string> = {}
  for (const [key, value] of Object.entries(actions ?? {})) {
    const nk = normalizeKind(key)
    if (nk !== norm && (value === "warn" || value === "block")) next[nk] = value
  }
  if (action !== "mask") next[norm] = action
  return next
}

/** 按行或中英文逗号切开，去空白并按不分大小写去重。 */
export function parseAllow(text: string): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of text.split(/[\n,，]/)) {
    const value = raw.trim()
    const key = value.toLowerCase()
    if (!value || seen.has(key)) continue
    seen.add(key)
    out.push(value)
  }
  return out
}

/** 自定义脱敏词解析：按行或逗号切开，过滤长度 < 2 的词，按大小写敏感设置去重。 */
export function parseWords(text: string, anyCase: boolean): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of text.split(/[\n,，]/)) {
    const value = raw.trim()
    if ([...value].length < 2) continue
    const key = anyCase ? value.toLowerCase() : value
    if (seen.has(key)) continue
    seen.add(key)
    out.push(value)
  }
  return out
}

export function sanitizeRuleKind(raw: string): string {
  let out = raw.trim().toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^_+|_+$/g, "")
  if (!out) return "CUSTOM"
  if (!/^[A-Z]/.test(out)) out = `CUSTOM_${out}`
  return out.slice(0, 24).replace(/_+$/, "") || "CUSTOM"
}

export function validateCustomRule(rule: PrivacyCustomRule): string | null {
  const prefix = rule.prefix.trim()
  const regex = rule.regex.trim()
  if (prefix && regex) return "前缀和正则表达式只能二选一"
  if (!prefix && !regex) return "请填写密钥前缀或正则表达式"
  if (prefix) {
    const len = [...prefix].length
    if (len < 3 || len > 64) return "前缀长度须在 3–64 个字符之间"
  }
  if (regex && regex.length > 300) return "正则表达式不能超过 300 字符"
  return null
}

/** 判定 URL 是否指向本机或局域网（供供应商编辑弹窗决定是否展示「请求不脱敏」开关）。 */
export function isLocalOrLanUrl(raw: string | null | undefined): boolean {
  if (!raw || !raw.trim()) return false
  let host: string
  try {
    host = new URL(raw.trim()).hostname.replace(/^\[|\]$/g, "").toLowerCase()
  } catch {
    return false
  }
  if (!host) return false
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".localhost") || host === "::1") return true
  if (host.startsWith("fc") || host.startsWith("fd") || host.startsWith("fe80:")) return true
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host)
  if (!m) return false
  const [a, b] = [Number(m[1]), Number(m[2])]
  if (m.slice(1).some((n) => Number(n) > 255)) return false
  if (a === 127 || a === 10) return true
  if (a === 192 && b === 168) return true
  if (a === 172 && b >= 16 && b <= 31) return true
  if (a === 169 && b === 254) return true
  return false
}

export function kindName(kind: string): string {
  const norm = normalizeKind(kind)
  return PRIVACY_MASKING_KINDS.find((item) => item.kind === norm)?.name ?? norm
}

export function byLabel(by: string | undefined): string {
  switch (by) {
    case "word": return "自定义词"
    case "yours": return "自定义规则"
    case "known": return "历史记忆"
    case "rule":
    default: return "内置规则"
  }
}

export function recordSummary(record: MaskRecordDto): string {
  if (record.blocked) return "已拦下，没有发出"
  const masked = record.masked
  const warned = record.warned ?? record.hits.filter((h) => h.action === "warn").length
  const parts: string[] = []
  if (masked > 0 || warned === 0) parts.push(`遮住 ${masked} 处`)
  if (warned > 0) parts.push(`只记录 ${warned} 处`)
  if ((record.restored ?? 0) > 0) parts.push(`回填 ${record.restored} 处`)
  return parts.join(" · ")
}

export function hitSides(hit: MaskHitDto): { before: string; after: string } {
  const value = `${hit.preview}（${hit.length} 字）`
  const sent = hit.action === "mask" && hit.placeholder
    ? hit.placeholder
    : hit.action === "block"
      ? "（整条请求未发出）"
      : value
  return { before: `${hit.left}【${value}】${hit.right}`, after: `${hit.left}${sent}${hit.right}` }
}
