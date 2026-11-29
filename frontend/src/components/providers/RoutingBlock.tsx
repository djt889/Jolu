import { useCallback, useEffect, useState } from "react"
import { cn } from "@/lib/utils"
import { api, isTauri, listenEvent } from "@/lib/api"
import { EVENTS } from "@/lib/events"
import { useLatestGate } from "@/hooks/useLatestGate"
import { canLiveFetchModels, gatewayApi, type CatalogModelDto, type GroupMemberDto, type SourceUsageDto, type VendorPoolDto } from "@/lib/gatewayApi"
import { connectionProviderEntry } from "@/lib/providerCatalog"
import { useToast } from "@/components/ui/Toast"
import { isLocalOrLanUrl } from "@/components/settings/privacyMasking"
import { Icon } from "@/icons"
import { Button, Switch } from "@/ui"
import type { Connection } from "@/types"

function canLiveFetchAccount(account: Connection): boolean {
  return canLiveFetchModels(account.platformId, account.kind)
}

export interface RoutingIndex {
  modelsBySlug: Map<string, string[]>
  labelsBySlug: Map<string, Map<string, string>>
  groupsBySlug: Map<string, { slug: string; position: number }[]>
  poolsBySlug: Map<string, VendorPoolDto>
  defaultConnection: string | null
  usage: SourceUsageDto[]
  reload: () => void
}

/** 模型池目录、厂商池与模型组合索引；账号卡与编辑弹窗共用一份。 */
export function useRoutingIndex(): RoutingIndex {
  const [catalog, setCatalog] = useState<CatalogModelDto[]>([])
  const [groups, setGroups] = useState<{ slug: string; members: GroupMemberDto[] }[]>([])
  const [pools, setPools] = useState<VendorPoolDto[]>([])
  const [defaultConnection, setDefault] = useState<string | null>(null)
  const [usage, setUsage] = useState<SourceUsageDto[]>([])
  const gate = useLatestGate()
  const reload = useCallback(() => {
    if (!isTauri) return
    const isLatest = gate.begin()
    const take = <T,>(apply: (value: T) => void) => (value: T) => { if (isLatest()) apply(value) }
    void gatewayApi.catalog().then(take(setCatalog)).catch(() => { if (isLatest()) setCatalog([]) })
    void gatewayApi.groupList().then(take(setGroups)).catch(() => { if (isLatest()) setGroups([]) })
    void gatewayApi.pools().then(take(setPools)).catch(() => { if (isLatest()) setPools([]) })
    void gatewayApi.status().then(take((status) => setDefault(status.default_connection))).catch(() => undefined)
    void gatewayApi.sourceUsage().then(take(setUsage)).catch(() => { if (isLatest()) setUsage([]) })
  }, [gate])
  useEffect(() => { reload() }, [reload])
  useEffect(() => {
    let disposed = false
    const offs: Array<() => void> = []
    const keep = (off: () => void) => { if (disposed) off(); else offs.push(off) }
    void listenEvent(EVENTS.GATEWAY_CATALOG_CHANGED, reload).then(keep)
    void listenEvent(EVENTS.CONNECTIONS_CHANGED, reload).then(keep)
    return () => { disposed = true; offs.forEach((off) => off()) }
  }, [reload])

  const modelsBySlug = new Map<string, string[]>()
  const labelsBySlug = new Map<string, Map<string, string>>()
  for (const model of catalog) {
    if (!model.slug) continue
    modelsBySlug.set(model.slug, [...(modelsBySlug.get(model.slug) ?? []), model.model])
    if (model.label) {
      const labels = labelsBySlug.get(model.slug) ?? new Map<string, string>()
      labels.set(model.model, model.label)
      labelsBySlug.set(model.slug, labels)
    }
  }
  const groupsBySlug = new Map<string, { slug: string; position: number }[]>()
  for (const group of groups) {
    group.members.forEach((member, index) => {
      const list = groupsBySlug.get(member.slug) ?? []
      if (!list.some((item) => item.slug === group.slug)) list.push({ slug: group.slug, position: index + 1 })
      groupsBySlug.set(member.slug, list)
    })
  }
  const poolsBySlug = new Map<string, VendorPoolDto>()
  for (const pool of pools) {
    poolsBySlug.set(pool.pool_slug, pool)
  }
  return { modelsBySlug, labelsBySlug, groupsBySlug, poolsBySlug, defaultConnection, usage, reload }
}

function useServeToggle(account: Connection, onChanged: () => void, hasModels: () => boolean) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const toggle = async () => {
    if (!isTauri || busy) return
    setBusy(true)
    const turningOn = !account.serve_enabled
    try {
      await gatewayApi.setServe(account.id, turningOn)
      toast.success(turningOn ? `已把 ${account.baseName} 加入模型池` : `已把 ${account.baseName} 移出模型池`)
      onChanged()
      const alreadyHasModels = hasModels()
      if (turningOn && canLiveFetchAccount(account) && (!alreadyHasModels || account.platformId === "codex")) {
        try {
          await gatewayApi.refreshModels(account.id)
          onChanged()
        } catch (error) {
          if (!alreadyHasModels) {
            toast.danger("模型清单还没拉到", `${String(error)}。可在模型池中点「刷新模型」重试`)
          }
        }
      }
    } catch (error) {
      toast.danger("操作失败", String(error))
    } finally {
      setBusy(false)
    }
  }
  return { busy, toggle }
}

/** ZCode 竖卡背面紧凑双通道切换（S-04 背面③：自动 / Start / Coding） */
export function ZcodeChannelRow({
  account,
  compact = false,
  onChanged,
}: {
  account: Connection
  compact?: boolean
  onChanged: () => void
}) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const current = account.startChannel ?? "auto"
  const setChannel = async (channel: "auto" | "start-plan" | "coding-plan") => {
    if (!isTauri || busy || channel === current) return
    setBusy(true)
    try {
      await api.setZcodeChannel(account.id, channel)
      toast.success(channel === "auto" ? "订阅通道已切回自动" : channel === "start-plan" ? "已锁定 Start Plan 通道" : "已锁定 Coding Plan 通道")
      onChanged()
    } catch (error) {
      toast.danger("切换失败", String(error))
    } finally {
      setBusy(false)
    }
  }
  const choices = compact
    ? ([["auto", "自动"], ["start-plan", "Start"], ["coding-plan", "Coding"]] as const)
    : ([["auto", "自动"], ["start-plan", "Start Plan"], ["coding-plan", "Coding Plan"]] as const)
  return (
    <div
      className={cn(
        "flex shrink-0 items-center gap-1.5 rounded-[9px] border border-jn-line bg-jn-surface",
        compact ? "px-2 py-1" : "px-2.5 py-2",
      )}
      data-channel-row
    >
      <span className={cn("shrink-0 text-jn-text-3", compact ? "text-[10px]" : "text-[11px]")}>通道</span>
      <div className="ml-auto flex items-center gap-0.5">
        {choices.map(([channel, label]) => (
          <button
            key={channel}
            type="button"
            disabled={busy || !isTauri}
            aria-pressed={current === channel}
            onClick={() => void setChannel(channel)}
            className={cn(
              "rounded-[6px] px-1.5 py-0.5 outline-none transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-jn-focus disabled:opacity-50",
              compact ? "text-[10px]" : "text-[11px]",
              current === channel ? "bg-jn-primary-soft font-bold text-jn-primary-ink" : "text-jn-text-3 hover:bg-jn-well hover:text-jn-text",
            )}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}

/** S-04 3D 竖卡背面底部的紧凑「参与模型池」开关条 */
export function RoutingCardRow({
  account,
  index,
  readOnly,
  onChanged,
  onOpenPool,
}: {
  account: Connection
  index: RoutingIndex
  readOnly?: boolean
  onChanged: () => void
  onOpenPool?: (poolSlug: string | null) => void
}) {
  const poolKey = account.poolSlug ?? account.slug ?? ""
  const pool = poolKey ? index.poolsBySlug.get(poolKey) ?? null : null
  const modelsCount = pool
    ? pool.models.filter((m) => m.enabled).length
    : (poolKey ? index.modelsBySlug.get(poolKey)?.length ?? 0 : 0)
  const peerCount = pool?.channels.length ?? (account.serve_enabled ? 1 : 0)
  const vendorTitle = connectionProviderEntry(account).name.replace(/\s*(Code|CLI|国内版|国际版)$/i, "")
  const { busy, toggle } = useServeToggle(account, () => { index.reload(); onChanged() }, () => modelsCount > 0)

  const label = !account.serve_enabled
    ? "参与模型池"
    : peerCount > 1
      ? `${vendorTitle} ${peerCount} ${account.kind === "api" ? "Key" : "号"}轮替 →`
      : `已加入 ${vendorTitle} 模型池 →`

  return (
    <div
      className={cn(
        "flex h-[34px] shrink-0 items-center gap-1.5 rounded-[11px] border px-2.5",
        account.serve_enabled
          ? "border-jn-mint-2 bg-jn-primary-wash"
          : "border-jn-line bg-jn-well",
      )}
      data-routing-row
    >
      <Icon name="layers" size="xs" className={cn("shrink-0", account.serve_enabled ? "text-jn-primary" : "text-jn-text-3")} />
      {account.serve_enabled && onOpenPool ? (
        <button
          type="button"
          onClick={() => onOpenPool(poolKey || null)}
          className="min-w-0 flex-1 truncate text-left text-[10.5px] font-semibold text-jn-primary-ink hover:underline"
        >
          {label}
        </button>
      ) : (
        <span className={cn("min-w-0 flex-1 truncate text-[10.5px] font-semibold", account.serve_enabled ? "text-jn-primary-ink" : "text-jn-text-3")}>
          {label}
        </span>
      )}
      <Switch
        size="sm"
        checked={account.serve_enabled}
        disabled={busy || Boolean(readOnly) || !isTauri}
        label={account.serve_enabled ? "移出模型池" : "加入模型池"}
        onChange={() => void toggle()}
      />
    </div>
  )
}

/** S-06 ① 编辑连接弹窗内的极简模型池条（去掉前缀改名与权重配置，保留一键开关与直达模型池） */
export function RoutingEditSection({
  account,
  onChanged,
  onOpenPool,
}: {
  account: Connection
  onChanged: () => void
  onOpenPool?: (poolSlug: string | null) => void
}) {
  const toast = useToast()
  const index = useRoutingIndex()
  const [fetchingModels, setFetchingModels] = useState(false)
  const poolKey = account.poolSlug ?? account.slug ?? ""
  const pool = poolKey ? index.poolsBySlug.get(poolKey) ?? null : null
  const enabledModels = pool ? pool.models.filter((m) => m.enabled).length : (poolKey ? index.modelsBySlug.get(poolKey)?.length ?? 0 : 0)
  const totalModels = pool ? pool.models.length : enabledModels
  const othersCount = Math.max(0, (pool?.channels.length ?? 1) - 1)
  const vendorTitle = connectionProviderEntry(account).name
  const canFetch = canLiveFetchAccount(account)
  const { busy, toggle } = useServeToggle(account, () => { index.reload(); onChanged() }, () => totalModels > 0)
  const [unredactedBusy, setUnredactedBusy] = useState(false)
  const canSkipRedaction = account.kind === "api" && isLocalOrLanUrl(account.baseUrl)

  const toggleUnredacted = async (next: boolean) => {
    if (!isTauri || unredactedBusy) return
    setUnredactedBusy(true)
    try {
      await api.connectionUnredactedSet(account.id, next)
      toast.success(
        next ? "已对该本地供应商关闭脱敏" : "已恢复对该供应商脱敏",
        next ? "发往该本机/局域网地址的请求将保留原文" : "发往该地址的请求将按隐私设置脱敏",
      )
      onChanged()
    } catch (error) {
      toast.danger("更新免脱敏设置失败", String(error))
    } finally {
      setUnredactedBusy(false)
    }
  }

  const handleFetchModels = async () => {
    if (!isTauri || fetchingModels) return
    setFetchingModels(true)
    try {
      const models = await gatewayApi.refreshModels(account.id)
      index.reload()
      onChanged()
      toast.success(`已拉取 ${models.length} 个上游模型`)
    } catch (error) {
      toast.danger("拉取上游模型失败", String(error))
    } finally {
      setFetchingModels(false)
    }
  }

  const summary = !account.serve_enabled
    ? "开启后自动并入同厂商模型池参与轮替兜底"
    : othersCount > 0
      ? `已与另外 ${othersCount} ${account.kind === "api" ? "把" : "个"} ${vendorTitle} ${account.kind === "api" ? "Key" : "账号"}自动轮替 · 开启 ${enabledModels}/${totalModels} 个模型`
      : `已加入 ${vendorTitle} 模型池 · 开启 ${enabledModels}/${totalModels} 个模型`

  return (
    <>
    <section
      className={cn(
        "flex flex-col gap-2 rounded-[16px] border p-3.5",
        account.serve_enabled ? "border-jn-primary-soft bg-jn-primary-wash" : "border-jn-line bg-jn-well",
      )}
      aria-label="参与模型池"
    >
      <div className="flex items-center gap-2">
        <Icon name="layers" size="sm" className={account.serve_enabled ? "text-jn-primary" : "text-jn-text-3"} />
        <span className="min-w-0 flex-1 text-[13px] font-bold text-jn-text">参与模型池</span>
        <Switch
          size="sm"
          checked={account.serve_enabled}
          disabled={busy || !isTauri}
          label={account.serve_enabled ? "移出模型池" : "加入模型池"}
          onChange={() => void toggle()}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
        <span className="min-w-0 flex-1 text-jn-text-2">{summary}</span>
        <div className="flex shrink-0 items-center gap-2">
          {canFetch && (
            <Button
              kind="ghost"
              size="sm"
              icon="refresh"
              loading={fetchingModels}
              disabled={busy || !isTauri}
              onClick={() => void handleFetchModels()}
            >
              拉取上游模型
            </Button>
          )}
          {onOpenPool && (
            <button
              type="button"
              onClick={() => onOpenPool(poolKey || null)}
              className="shrink-0 font-bold text-jn-primary-ink hover:underline"
            >
              去模型池管理 →
            </button>
          )}
        </div>
      </div>
    </section>
    {canSkipRedaction && (
      <section
        className={cn(
          "flex flex-col gap-1.5 rounded-[16px] border p-3.5",
          account.unredacted ? "border-jn-primary-soft bg-jn-primary-wash" : "border-jn-line bg-jn-well",
        )}
        aria-label="本机或局域网请求不脱敏"
      >
        <div className="flex items-center gap-2">
          <Icon name="shield" size="sm" className={account.unredacted ? "text-jn-primary" : "text-jn-text-3"} />
          <span className="min-w-0 flex-1 text-[13px] font-bold text-jn-text">请求不脱敏（本地 / 局域网）</span>
          <Switch
            size="sm"
            checked={Boolean(account.unredacted)}
            disabled={unredactedBusy || !isTauri}
            label="本地地址请求不脱敏"
            onChange={(next) => void toggleUnredacted(next)}
          />
        </div>
        <p className="text-[11.5px] leading-relaxed text-jn-text-2">
          仅限运行在本机或内网的模型（如 Ollama / LM Studio）；若该地址是会转发到外部厂商的本地代理，请保持关闭。
        </p>
      </section>
    )}
    </>
  )
}
