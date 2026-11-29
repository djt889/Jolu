import { useMemo, useState } from "react"
import { History, ShieldCheck, SlidersHorizontal } from "lucide-react"
import { isTauri } from "@/lib/api"
import { settingsApi } from "@/lib/settingsApi"
import { useSettings } from "@/hooks/useSettings"
import { useToast } from "@/components/ui/Toast"
import {
  MASK_ACTIONS,
  MASKING_PLACEHOLDER_SAMPLE,
  PERSONAL_CATEGORIES,
  PRIVACY_MASKING_KINDS,
  actionOf,
  categoryOn,
  effectivePrivacyConfig,
  isPrivacyActive,
  parseAllow,
  parseWords,
  withAction,
  type MaskAction,
  type PrivacyConfigInput,
  type PrivacyCustomRule,
} from "./privacyMasking"
import { PrivacyRulesEditor } from "./PrivacyRulesEditor"
import { PrivacyPreviewBox } from "./PrivacyPreviewBox"
import { PrivacyRecordsDialog } from "./PrivacyRecordsDialog"
import { ActionButton, Segmented, SettingsGroup, SettingsRow, Switch } from "./settingsUi"

/**
 * 设置 › 隐私脱敏（独立分类页，结构对齐 magpie：要遮什么 → 发现敏感值时 → 试一试 → 脱敏记录）。
 */
export function PrivacySection() {
  const cfg = useSettings()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const [records, setRecords] = useState(false)
  const [showAllKinds, setShowAllKinds] = useState(false)

  const current = useMemo(() => effectivePrivacyConfig(cfg.settings), [cfg.settings])
  const savedWordsText = current.words.join("\n")
  const savedAllowText = current.allow.join("\n")
  const [wordsDraft, setWordsDraft] = useState<string | null>(null)
  const [allowDraft, setAllowDraft] = useState<string | null>(null)

  const disabled = !cfg.ready || busy || !isTauri
  const active = isPrivacyActive(current)

  const commitConfig = async (next: PrivacyConfigInput, successTitle?: string, successDesc?: string) => {
    if (busy) return
    setBusy(true)
    try {
      await settingsApi.privacyConfigSet(next)
      if (successTitle) toast.success(successTitle, successDesc)
    } catch (reason) {
      toast.danger("隐私脱敏设置未保存", String(reason))
      throw reason
    } finally {
      setBusy(false)
    }
  }

  const toggleSecrets = (on: boolean) =>
    void commitConfig(
      { ...current, secrets: on, shape: on ? current.shape : false },
      on ? "已开启脱敏密钥" : "已关闭脱敏密钥",
      on ? "API Key、私钥、JWT、密码与自定义规则将在离开本机前脱敏" : undefined,
    ).catch(() => {})

  const toggleShape = (on: boolean) =>
    void commitConfig(
      { ...current, shape: on },
      on ? "已开启保留密钥格式" : "已切回标准占位符",
      on ? "密钥会替换为同前缀同长度的假密钥，回复后自动还原" : undefined,
    ).catch(() => {})

  const togglePersonal = (on: boolean) =>
    void commitConfig(
      { ...current, personal: on },
      on ? "已开启脱敏个人信息" : "已关闭脱敏个人信息",
      on ? "邮箱、手机号、身份证号、银行卡号及下方已勾选项将脱敏" : undefined,
    ).catch(() => {})

  const toggleCategory = (id: string, on: boolean) => {
    const nextKinds = { ...current.kinds, [id]: on }
    void commitConfig({ ...current, kinds: nextKinds }).catch(() => {})
  }

  const saveWords = () => {
    const words = parseWords(wordsDraft ?? savedWordsText, current.words_any_case)
    void commitConfig(
      { ...current, words },
      "自定义脱敏词已保存",
      words.length ? `共 ${words.length} 项（日期词自动匹配同日常见写法）` : "清单已清空",
    ).then(() => setWordsDraft(null)).catch(() => {})
  }

  const saveRules = (rules: PrivacyCustomRule[]) =>
    commitConfig({ ...current, rules }, "自定义脱敏规则已保存")

  const setAction = (kind: string, action: MaskAction) =>
    void commitConfig({ ...current, actions: withAction(current.actions, kind, action) }).catch(() => {})

  const saveAllow = () => {
    const allow = parseAllow(allowDraft ?? savedAllowText)
    void commitConfig(
      { ...current, allow },
      "从不脱敏清单已保存",
      allow.length ? `共 ${allow.length} 项` : "清单已清空",
    ).then(() => setAllowDraft(null)).catch(() => {})
  }

  // 动作列表：默认展示核心密钥类 + 自定义词 + 自定义规则 + 非默认动作；其余 14 项个人数据可一键展开
  const customRuleKinds = useMemo(() => {
    const builtin = new Set(PRIVACY_MASKING_KINDS.map((k) => k.kind))
    const seen = new Set<string>()
    const extra: { kind: string; name: string; hint: string }[] = []
    for (const rule of current.rules) {
      const k = rule.kind || "CUSTOM"
      if (!builtin.has(k) && !seen.has(k)) {
        seen.add(k)
        extra.push({ kind: k, name: k, hint: "自定义脱敏规则" })
      }
    }
    return extra
  }, [current.rules])

  const visibleKinds = useMemo(() => {
    const base = [...PRIVACY_MASKING_KINDS, ...customRuleKinds.map((x) => ({ ...x, group: "secret" as const }))]
    if (showAllKinds) return base
    return base.filter(
      (item) => item.group !== "personal" || actionOf(current.actions, item.kind) !== "mask",
    )
  }, [customRuleKinds, showAllKinds, current.actions])

  const hiddenPersonalCount = PRIVACY_MASKING_KINDS.filter(
    (item) => item.group === "personal" && actionOf(current.actions, item.kind) === "mask",
  ).length

  return (
    <div className="flex flex-col gap-3.5">
      {/* 1. 要遮什么 */}
      <SettingsGroup
        icon={ShieldCheck}
        title="要遮什么"
        desc={active
          ? "已生效：经本机路由发往外部厂商的请求在离开前自动脱敏，回复到达后自动还原；替换表仅驻留内存，引擎不可用时 503 拒发。"
          : "默认关闭；打开下方任意一项（或填写自定义脱敏词）后立即对下一条网关请求生效。"}
      >
        <SettingsRow
          className="min-h-[72px]"
          title="脱敏密钥"
          desc="API Key、PEM 私钥、JWT / Bearer 令牌、URL 与口语密码、.env 凭证字段及下方自定义规则。"
          control={<Switch liquid label="脱敏密钥" on={current.secrets} disabled={disabled} onChange={toggleSecrets} />}
        />
        {current.secrets && (
          <SettingsRow
            className="min-h-[68px]"
            title="保留密钥格式"
            desc="把密钥换成同前缀、同长度、同字符类的假密钥（如 sk-proj-… 仍是 sk-proj-…），避免部分工具或提示词校验报错；回复仍完整还原。"
            control={<Switch liquid label="保留密钥格式" on={current.shape} disabled={disabled} onChange={toggleShape} />}
          />
        )}
        <SettingsRow
          className="min-h-[72px]"
          title="脱敏个人信息"
          desc="邮箱、中国大陆手机号、校验位合法的 18 位身份证号与银行卡号，并按下方子项扩展。"
          control={<Switch liquid label="脱敏个人信息" on={current.personal} disabled={disabled} onChange={togglePersonal} />}
        />

        {current.personal && (
          <div className="flex flex-col gap-2.5 border-t border-jn-line py-3.5">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[12.5px] font-medium text-jn-text">更多个人信息子项（10 项）</span>
              <span className="text-[11px] text-jn-text-3">后 4 项在日常编码请求中高频出现，默认关闭</span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {PERSONAL_CATEGORIES.map((cat) => {
                const on = categoryOn(current, cat.id)
                return (
                  <div
                    key={cat.id}
                    className="flex items-center justify-between gap-2.5 rounded-xl border border-jn-line bg-jn-well px-3 py-2"
                  >
                    <div className="flex min-w-0 flex-1 flex-col">
                      <span className="text-xs font-medium text-jn-text">{cat.name}</span>
                      <span className="truncate text-[11px] text-jn-text-3" title={cat.hint}>{cat.hint}</span>
                    </div>
                    <Switch
                      label={cat.name}
                      on={on}
                      disabled={disabled}
                      onChange={(next) => toggleCategory(cat.id, next)}
                    />
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* 自定义脱敏词 */}
        <div className="flex flex-col gap-2 border-t border-jn-line py-3.5">
          <span className="text-[13px] font-medium text-jn-text">自定义脱敏词</span>
          <span className="text-[11.5px] text-jn-text-3">
            不想发给厂商的人名、项目代号或内部域名（每行或逗号分隔，至少 2 字）。填写无歧义日期（如 1990-05-12）会自动匹配同日各种中英文写法，不误伤版本号。
          </span>
          <textarea
            aria-label="自定义脱敏词"
            value={wordsDraft ?? savedWordsText}
            disabled={disabled}
            onChange={(event) => setWordsDraft(event.target.value)}
            rows={2}
            placeholder="例如：Nightjar, db.acme-corp.cn, 1990-05-12"
            className="w-full resize-y rounded-lg border border-jn-line bg-jn-surface px-3 py-2 font-mono text-xs text-jn-text outline-none focus-visible:outline-2 focus-visible:outline-jn-primary disabled:opacity-60"
          />
          <div className="flex flex-wrap items-center justify-between gap-3 pt-0.5">
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 text-xs text-jn-text-2">
                <Switch
                  label="脱敏词不区分大小写"
                  on={current.words_any_case}
                  disabled={disabled}
                  onChange={(on) => void commitConfig({ ...current, words_any_case: on }).catch(() => {})}
                />
                <span>不区分大小写</span>
              </label>
              <label className="flex items-center gap-2 text-xs text-jn-text-2">
                <Switch
                  label="脱敏词仅整词匹配"
                  on={current.words_whole}
                  disabled={disabled}
                  onChange={(on) => void commitConfig({ ...current, words_whole: on }).catch(() => {})}
                />
                <span>仅整词匹配</span>
              </label>
            </div>
            <div className="flex gap-2">
              {wordsDraft !== null && <ActionButton disabled={busy} onClick={() => setWordsDraft(null)}>还原</ActionButton>}
              <ActionButton tone="accent" disabled={disabled || wordsDraft === null} onClick={saveWords}>保存脱敏词</ActionButton>
            </div>
          </div>
        </div>

        {/* 自定义脱敏规则 */}
        <PrivacyRulesEditor rules={current.rules} disabled={disabled} onSave={saveRules} />
      </SettingsGroup>

      {/* 2. 发现敏感值时 */}
      <SettingsGroup
        icon={SlidersHorizontal}
        title="发现敏感值时"
        desc="按敏感值种类设置默认动作，并管理放行清单；本机或局域网供应商可在「供应商 › 编辑连接」中单独关闭脱敏。"
      >
        <div className="flex flex-col gap-2 py-3.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-[13px] font-medium text-jn-text">各类处理方式</span>
            <span className="text-[11.5px] text-jn-text-3">
              遮住：替换为 <code className="rounded bg-jn-well px-1 py-px font-mono text-[11px]">{MASKING_PLACEHOLDER_SAMPLE}</code> · 只记录：原样发出 · 拦下：400 拒发
            </span>
          </div>
          <ul className="flex flex-col gap-1.5 pt-0.5">
            {visibleKinds.map((item) => (
              <li key={item.kind} className="flex items-center gap-3">
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-xs text-jn-text">{item.name}</span>
                  <span className="truncate text-[11.5px] text-jn-text-3">{item.hint}</span>
                </span>
                <Segmented
                  label={`${item.name}的处理方式`}
                  items={MASK_ACTIONS.map((a) => ({ value: a.value, label: a.label }))}
                  value={actionOf(current.actions, item.kind)}
                  disabled={disabled}
                  onChange={(action) => setAction(item.kind, action)}
                />
              </li>
            ))}
          </ul>
          {hiddenPersonalCount > 0 && (
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowAllKinds((v) => !v)}
                className="text-[12px] font-medium text-jn-primary-ink hover:underline"
              >
                {showAllKinds ? "收起个人数据类型" : `展开全部类型（含 ${hiddenPersonalCount} 项个人数据）`}
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2 border-t border-jn-line py-3.5">
          <span className="text-[13px] font-medium text-jn-text">从不脱敏</span>
          <span className="text-[11.5px] text-jn-text-3">
            这些值总是原样发出（整段匹配、不分大小写），比如团队邮箱、测试密钥；每行一个或逗号分隔，最多 200 项。交接摘要脱敏同样放过它们。
          </span>
          <textarea
            aria-label="从不脱敏的值"
            value={allowDraft ?? savedAllowText}
            disabled={disabled}
            onChange={(event) => setAllowDraft(event.target.value)}
            rows={2}
            className="w-full resize-y rounded-lg border border-jn-line bg-jn-surface px-3 py-2 font-mono text-xs text-jn-text outline-none focus-visible:outline-2 focus-visible:outline-jn-primary disabled:opacity-60"
          />
          <div className="flex justify-end gap-2">
            {allowDraft !== null && <ActionButton disabled={busy} onClick={() => setAllowDraft(null)}>还原</ActionButton>}
            <ActionButton tone="accent" disabled={disabled || allowDraft === null} onClick={saveAllow}>保存清单</ActionButton>
          </div>
        </div>
      </SettingsGroup>

      {/* 3. 试一试 */}
      <PrivacyPreviewBox config={current} />

      {/* 4. 脱敏记录与边界说明 */}
      <SettingsGroup
        icon={History}
        title="脱敏记录与边界"
        desc="所有原值与替换表只驻留本机内存，不写日志、不落盘；重启后清空。"
      >
        <SettingsRow
          title="脱敏记录"
          desc="查看最近网关请求的遮蔽、提醒、拦截与回复回填明细（不含原值）。"
          control={<ActionButton disabled={!isTauri} onClick={() => setRecords(true)}>查看记录</ActionButton>}
        />
        <p className="border-t border-jn-line py-3 text-[11.5px] leading-[1.6] text-jn-text-3">
          自动保护协议字段、工具 Schema 定义、图片 base64 与带签名思考块；本地 AI 语义识别模型（自由文本人名 / 住址）暂未接入。
        </p>
      </SettingsGroup>

      {records && <PrivacyRecordsDialog onClose={() => setRecords(false)} />}
    </div>
  )
}
