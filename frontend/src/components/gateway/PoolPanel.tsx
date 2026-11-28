import { useEffect, useMemo, useRef, useState } from "react"
import { invoke, isTauri, type AppSettings } from "@/lib/api"
import {
  gatewayApi, type ClientKeySummaryDto, type VendorPoolChannelDto, type VendorPoolDto, type WiringStatusDto,
} from "@/lib/gatewayApi"
import { settingsApi } from "@/lib/settingsApi"
import { accountQueries, formatMoney } from "@/lib/accountDisplay"
import { connectionProviderId, PROVIDERS, type ProviderId } from "@/lib/providerCatalog"
import { remainingPercent } from "@/lib/quota"
import { useBalance, useQuota } from "@/hooks/useQuota"
import { PlatformLogo } from "@/components/brand/PlatformLogo"
import { AccountConnectDialog } from "@/components/providers/AccountConnectDialog"
import { useToast } from "@/components/ui/Toast"
import { Icon } from "@/icons"
import { Collapse } from "@/motion"
import { Banner, Button, Checkbox, Count, IconButton, Input, StatusPill, Tag, type StatusTone } from "@/ui"
import { cn } from "@/lib/utils"
import type { Connection } from "@/types"
import { GroupEditorPanel } from "./GroupEditorPanel"
import { isLightMember, memberParts, simpleModeLabel, type RoutingGroupDto } from "./routingGroups"

const RANK_CIRCLES = ["①", "②", "③", "④", "⑤", "⑥", "⑦", "⑧", "⑨"]

function rankBadge(index: number): string {
  return RANK_CIRCLES[index] ?? `#${index + 1}`
}

function resolveProviderForPool(pool: VendorPoolDto, connections: readonly Connection[]): ProviderId {
  const first = pool.channels[0] ? connections.find((c) => c.id === pool.channels[0].connection_id) : undefined
  if (first) {
    const matched = connectionProviderId(first)
    if (matched) return matched
  }
  const bySlug = PROVIDERS.find((p) => p.id === pool.pool_slug || p.platformId === pool.platform)
  return bySlug?.id ?? "custom"
}

const LIVE_FETCH_AUTH_PLATFORMS = new Set(["zcode", "grok", "gemini", "qoder", "trae", "workbuddy"])

function canLiveFetchChannel(platform: string, kind: string): boolean {
  return kind === "api" || LIVE_FETCH_AUTH_PLATFORMS.has(platform)
}

function isChannelFetchable(platform: string, channel: VendorPoolChannelDto): boolean {
  if (!canLiveFetchChannel(platform, channel.kind)) return false
  return channel.status === "connected" || channel.status === "ok" || channel.status === "valid"
}

function groupChainSummary(group: RoutingGroupDto): string {
  if (group.members.length === 0) return "尚未添加模型"
  if (group.strategy === "intent") {
    const main = group.members.filter((m) => !isLightMember(m)).map((m) => memberParts(m.model).base)
    const light = group.members.filter((m) => isLightMember(m)).map((m) => memberParts(m.model).base)
    const parts: string[] = []
    if (main.length) parts.push(`主力：${main.join(" → ")}`)
    if (light.length) parts.push(`轻量：${light.join(" → ")}`)
    return parts.join("  ·  ")
  }
  return group.members.map((m) => `${m.slug}/${memberParts(m.model).base}`).join(" → ")
}

/**
 * S-01 / S-02 一页极简模型池（5 页签合并主视图）+ S-03 2 级模型组合编辑页。
 */
export function PoolPanel({
  connections,
  pools,
  groups,
  wiring = [],
  clientKeys = [],
  busy = false,
  focusPoolSlug = null,
  focusGroupSlug = null,
  onFocusHandled,
  run,
  onOpenConnection,
  onManage,
  onEditingChange,
}: {
  connections: Connection[]
  pools: VendorPoolDto[]
  groups: RoutingGroupDto[]
  wiring?: WiringStatusDto[]
  clientKeys?: ClientKeySummaryDto[]
  busy?: boolean
  focusPoolSlug?: string | null
  focusGroupSlug?: string | null
  onFocusHandled?: () => void
  run: (work: () => Promise<unknown>, ok?: string, throwOnFailure?: boolean) => Promise<boolean>
  onOpenConnection: (connectionId: string) => void
  onManage: () => void
  onEditingChange?: (editing: boolean) => void
}) {
  const toast = useToast()
  const [expanded, setExpanded] = useState<Set<string>>(() => (
    pools[0] ? new Set([pools[0].pool_slug]) : new Set()
  ))
  const autoExpanded = useRef(pools.length > 0)
  const [onlyEnabled, setOnlyEnabled] = useState<Record<string, boolean>>({})
  const [manualDrafts, setManualDrafts] = useState<Record<string, string>>({})
  const [search, setSearch] = useState("")
  const [refreshingAll, setRefreshingAll] = useState(false)
  const [refreshingPools, setRefreshingPools] = useState<Record<string, boolean>>({})
  const [connectingProvider, setConnectingProvider] = useState<ProviderId | null>(null)
  const [editingGroup, setEditingGroup] = useState<"new" | string | null>(null)

  useEffect(() => {
    if (!autoExpanded.current && pools.length > 0) {
      autoExpanded.current = true
      setExpanded(new Set([pools[0].pool_slug]))
    }
  }, [pools])

  useEffect(() => {
    if (focusGroupSlug) {
      setEditingGroup(focusGroupSlug)
      onFocusHandled?.()
    } else if (focusPoolSlug) {
      setEditingGroup(null)
      setExpanded((prev) => new Set(prev).add(focusPoolSlug))
      onFocusHandled?.()
    }
  }, [focusPoolSlug, focusGroupSlug, onFocusHandled])

  useEffect(() => {
    onEditingChange?.(editingGroup !== null)
  }, [editingGroup, onEditingChange])

  if (editingGroup !== null) {
    const currentGroup = editingGroup === "new" ? null : (groups.find((g) => g.slug === editingGroup) ?? null)
    return (
      <GroupEditorPanel
        key={editingGroup}
        initial={currentGroup}
        existingSlugs={groups.map((g) => g.slug)}
        pools={pools}
        wiring={wiring}
        clientKeys={clientKeys}
        busy={busy}
        run={run}
        onBack={() => setEditingGroup(null)}
        onSaved={() => setEditingGroup(null)}
      />
    )
  }

  const query = search.trim().toLowerCase()
  const totalChannels = pools.reduce((sum, p) => sum + p.channels.length, 0)
  const enabledModels = pools.reduce((sum, p) => sum + p.models.filter((m) => m.enabled).length, 0)

  const filteredGroups = query
    ? groups.filter((g) =>
        g.name.toLowerCase().includes(query)
        || g.slug.toLowerCase().includes(query)
        || g.members.some((m) => `${m.slug}/${m.model}`.toLowerCase().includes(query)),
      )
    : groups

  const filteredPools = query
    ? pools.filter((p) =>
        p.vendor_name.toLowerCase().includes(query)
        || p.pool_slug.toLowerCase().includes(query)
        || p.models.some((m) => m.model.toLowerCase().includes(query) || (m.label?.toLowerCase().includes(query) ?? false)),
      )
    : pools

  const refreshPoolModels = async (pool: VendorPoolDto) => {
    if (!isTauri || refreshingPools[pool.pool_slug]) return
    const targets = pool.channels.filter((c) => isChannelFetchable(pool.platform, c))
    if (targets.length === 0) {
      toast.info(`${pool.vendor_name} 暂无可实时拉取的上游通道`, "请检查账号登录状态或使用内置清单")
      return
    }
    setRefreshingPools((s) => ({ ...s, [pool.pool_slug]: true }))
    try {
      const results = await Promise.allSettled(targets.map((c) => gatewayApi.refreshModels(c.connection_id)))
      const fetchedSet = new Set<string>()
      const failedReasons: string[] = []
      results.forEach((res, idx) => {
        if (res.status === "fulfilled") {
          for (const m of res.value) fetchedSet.add(m)
        } else {
          failedReasons.push(`${targets[idx].name}：${String(res.reason)}`)
        }
      })
      await run(async () => undefined)
      if (failedReasons.length === 0) {
        toast.success(`已从 ${pool.vendor_name} 拉取 ${fetchedSet.size} 个上游模型`)
      } else if (fetchedSet.size > 0) {
        toast.warn(`${pool.vendor_name} 已拉取 ${fetchedSet.size} 个模型，部分通道失败`, failedReasons[0])
      } else {
        toast.danger(`拉取 ${pool.vendor_name} 上游模型失败`, failedReasons[0])
      }
    } finally {
      setRefreshingPools((s) => ({ ...s, [pool.pool_slug]: false }))
    }
  }

  const refreshAllModels = async () => {
    if (!isTauri || refreshingAll) return
    setRefreshingAll(true)
    try {
      const targets = pools.flatMap((p) =>
        p.channels
          .filter((c) => isChannelFetchable(p.platform, c))
          .map((c) => ({ vendor: p.vendor_name, channelName: c.name, id: c.connection_id })),
      )
      const [metaRes, ...channelResults] = await Promise.allSettled([
        gatewayApi.modelsDevRefresh(),
        ...targets.map((t) => gatewayApi.refreshModels(t.id)),
      ])
      await run(async () => undefined)
      const okCount = channelResults.filter((r) => r.status === "fulfilled").length
      const failures = channelResults
        .map((r, i) => (r.status === "rejected" ? `${targets[i].vendor}（${targets[i].channelName}）：${String(r.reason)}` : null))
        .filter((x): x is string => x !== null)
      if (failures.length === 0) {
        const metaNote = metaRes.status === "fulfilled" ? "与上下文信息" : ""
        toast.success(
          targets.length > 0
            ? `已从上游刷新 ${okCount} 个来源的模型清单${metaNote}`
            : `已刷新模型目录${metaNote}`,
        )
      } else if (okCount > 0) {
        toast.warn(`已刷新 ${okCount} 个来源，${failures.length} 个拉取失败`, failures[0])
      } else {
        toast.danger("拉取上游模型失败", failures[0])
      }
    } catch (err) {
      toast.danger("刷新未完成", String(err))
    } finally {
      setRefreshingAll(false)
    }
  }

  const togglePool = (slug: string) => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(slug)) next.delete(slug)
      else next.add(slug)
      return next
    })
  }

  return (
    <div className="@container flex min-w-0 flex-col gap-3.5" data-model-pool>
      {/* S-01 / S-02 顶部工具条 */}
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="text-[15px] font-bold text-jn-text">模型池</span>
        <span className="text-[12px] text-jn-text-3">
          {groups.length > 0 ? `${groups.length} 个模型组合 · ` : ""}
          {pools.length} 家厂商（共 {totalChannels} 个账号/Key） · {enabledModels} 个已开启模型
        </span>
        <span className="min-w-0 flex-1" />
        <Input
          size="md"
          icon="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="搜索模型或厂商"
          aria-label="搜索模型或厂商"
          className="w-[196px] shrink-0"
        />
        <Button kind="ghost" size="md" icon="refresh" loading={refreshingAll} disabled={busy} onClick={() => void refreshAllModels()}>
          刷新模型
        </Button>
        <Button kind="soft" size="md" icon="add" disabled={busy} onClick={() => setConnectingProvider("claude")}>
          添加账号
        </Button>
        {groups.length > 0 && (
          <Button kind="primary" size="md" icon="layers" disabled={busy} onClick={() => setEditingGroup("new")}>
            新建组合
          </Button>
        )}
      </div>

      {/* 区块 1 · 模型组合（无组合时退化为 S-02 的一行轻引导条） */}
      {groups.length === 0 ? (
        <section className="flex min-h-[48px] flex-wrap items-center gap-2.5 rounded-[18px] border border-jn-line bg-jn-surface px-4 py-2 shadow-jn-surface">
          <Icon name="layers" size="md" className="shrink-0 text-jn-primary" />
          <span className="text-[12.5px] font-bold text-jn-text">需要跨厂商兜底或省钱分流？</span>
          <span className="min-w-[200px] flex-1 text-[12px] text-jn-text-3">
            例如先用 Claude Opus，没额度自动换 GPT-6，或简单问题自动走 DeepSeek
          </span>
          <Button kind="soft" size="sm" icon="add" disabled={busy} onClick={() => setEditingGroup("new")}>
            新建模型组合
          </Button>
        </section>
      ) : filteredGroups.length > 0 && (
        <section className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2 px-1">
            <span className="text-[12px] font-bold text-jn-text-2">模型组合</span>
            <span className="text-[11.5px] text-jn-text-3">
              把不同厂商的模型绑成一个入口，没额度时自动换下一个或按难易省钱
            </span>
          </div>
          <div className="flex flex-col gap-2">
            {filteredGroups.map((group) => (
              <GroupSummaryCard
                key={group.slug}
                group={group}
                busy={busy}
                onEdit={() => setEditingGroup(group.slug)}
              />
            ))}
          </div>
        </section>
      )}

      {/* 区块 2 · 已接入厂商 */}
      <section className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2 px-1 pt-0.5">
          <span className="text-[12px] font-bold text-jn-text-2">已接入厂商</span>
          <span className="text-[11.5px] text-jn-text-3">
            同一厂商的多个账号 / Key 已自动合并轮替；勾上的模型会出现在 Agent 模型菜单里
          </span>
        </div>

        {pools.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-jn-card border border-dashed border-jn-line bg-jn-surface px-5 py-10 text-center">
            <span className="text-[13.5px] font-semibold text-jn-text">还没有加入模型池的账号</span>
            <span className="max-w-[440px] text-[12px] text-jn-text-3">
              点击上方「添加账号」连接订阅或 API Key，保存后会自动合并进模型池；也可去账号管理开启已有账号。
            </span>
            <div className="flex items-center gap-2">
              <Button kind="primary" size="sm" icon="add" onClick={() => setConnectingProvider("claude")}>
                添加账号
              </Button>
              <Button kind="ghost" size="sm" icon="external" onClick={onManage}>
                去账号管理
              </Button>
            </div>
          </div>
        ) : filteredPools.length === 0 ? (
          <p className="rounded-jn-card border border-dashed border-jn-line px-5 py-8 text-center text-[12px] text-jn-text-3">
            没有匹配「{search}」的厂商或模型。
          </p>
        ) : (
          <div className="flex flex-col gap-2.5">
            {filteredPools.map((pool) => {
              const open = expanded.has(pool.pool_slug) || Boolean(query)
              return (
                <VendorPoolCard
                  key={pool.pool_slug}
                  pool={pool}
                  connections={connections}
                  open={open}
                  query={query}
                  onlyEnabled={Boolean(onlyEnabled[pool.pool_slug])}
                  onToggleOnlyEnabled={() => setOnlyEnabled((s) => ({ ...s, [pool.pool_slug]: !s[pool.pool_slug] }))}
                  manualDraft={manualDrafts[pool.pool_slug] ?? ""}
                  onManualDraft={(val) => setManualDrafts((s) => ({ ...s, [pool.pool_slug]: val }))}
                  busy={busy}
                  refreshing={Boolean(refreshingPools[pool.pool_slug]) || refreshingAll}
                  onRefreshModels={() => void refreshPoolModels(pool)}
                  run={run}
                  onToggleOpen={() => { if (!query) togglePool(pool.pool_slug) }}
                  onAddSameVendor={() => setConnectingProvider(resolveProviderForPool(pool, connections))}
                  onOpenConnection={onOpenConnection}
                  onManage={onManage}
                />
              )
            })}
          </div>
        )}
      </section>

      {connectingProvider && (
        <AccountConnectDialog
          platform={connectingProvider}
          onClose={() => setConnectingProvider(null)}
          onSaved={() => { void run(async () => undefined) }}
        />
      )}
    </div>
  )
}

function GroupSummaryCard({
  group,
  busy,
  onEdit,
}: {
  group: RoutingGroupDto
  busy: boolean
  onEdit: () => void
}) {
  const toast = useToast()
  const groupId = `group/${group.slug}`
  const copy = () => {
    void navigator.clipboard.writeText(groupId)
      .then(() => toast.success("已复制", groupId))
      .catch(() => toast.danger("复制失败", "请手动复制"))
  }

  return (
    <div className="flex min-h-[58px] flex-wrap items-center gap-3 rounded-jn-card border border-jn-line bg-jn-surface px-4 py-2 shadow-jn-surface">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-[11px] bg-jn-primary-soft text-jn-primary-ink">
        <Icon name="layers" size="md" />
      </span>
      <div className="flex min-w-[220px] flex-1 flex-col gap-0.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[14px] font-bold text-jn-text">{group.name}</span>
          <code className="font-mono text-[12px] font-semibold text-jn-primary-ink">{groupId}</code>
          <Tag>{simpleModeLabel(group.strategy)}</Tag>
          {group.hide_members && <Tag>已收起单模型</Tag>}
        </div>
        <span className="truncate text-[11.5px] text-jn-text-3" title={groupChainSummary(group)}>
          {groupChainSummary(group)}
        </span>
      </div>
      <StatusPill tone="success">{`${group.members.length} 个模型就绪`}</StatusPill>
      <Button kind="soft" size="sm" icon="edit" disabled={busy} onClick={onEdit}>
        编辑
      </Button>
      <IconButton icon="copy" label={`复制 ${groupId}`} size="sm" kind="ghost" onClick={copy} />
    </div>
  )
}

function VendorPoolCard({
  pool,
  connections,
  open,
  query,
  onlyEnabled,
  onToggleOnlyEnabled,
  manualDraft,
  onManualDraft,
  busy,
  refreshing,
  onRefreshModels,
  run,
  onToggleOpen,
  onAddSameVendor,
  onOpenConnection,
  onManage,
}: {
  pool: VendorPoolDto
  connections: readonly Connection[]
  open: boolean
  query: string
  onlyEnabled: boolean
  onToggleOnlyEnabled: () => void
  manualDraft: string
  onManualDraft: (val: string) => void
  busy: boolean
  refreshing: boolean
  onRefreshModels: () => void
  run: (work: () => Promise<unknown>, ok?: string, throwOnFailure?: boolean) => Promise<boolean>
  onToggleOpen: () => void
  onAddSameVendor: () => void
  onOpenConnection: (connectionId: string) => void
  onManage: () => void
}) {
  const enabledCount = pool.models.filter((m) => m.enabled).length
  const totalModels = pool.models.length
  const canFetchUpstream = pool.channels.some((c) => canLiveFetchChannel(pool.platform, c.kind))
  const visibleModels = useMemo(() => {
    return pool.models.filter((m) => {
      if (onlyEnabled && !m.enabled) return false
      if (!query) return true
      return m.model.toLowerCase().includes(query) || (m.label?.toLowerCase().includes(query) ?? false)
    })
  }, [pool.models, onlyEnabled, query])

  const coolingCount = pool.channels.filter((c) => c.cooldown_remaining_ms > 0).length
  const healthyCount = pool.channels.filter((c) => c.status === "connected" && c.cooldown_remaining_ms === 0).length
  const healthTone: StatusTone = coolingCount > 0 || healthyCount < pool.channels.length ? "warning" : "success"
  const healthText = coolingCount > 0
    ? `${coolingCount} 通道冷却中`
    : `${healthyCount}/${pool.channels.length} 正常`

  const channelSummaryLabel = pool.kind === "api"
    ? (pool.channels.length > 1 ? `${pool.channels.length} 把 Key 自动轮替` : "1 把 Key")
    : (pool.channels.length > 1 ? `${pool.channels.length} 个订阅自动轮替` : "1 个订阅")

  const primaryConnection = pool.channels[0]
    ? connections.find((c) => c.id === pool.channels[0].connection_id) ?? null
    : null

  const submitManual = async () => {
    const trimmed = manualDraft.trim()
    if (!trimmed) return
    const ok = await run(
      () => gatewayApi.poolAddManualModel(pool.pool_slug, trimmed),
      `已添加模型 ${trimmed}`,
    )
    if (ok) onManualDraft("")
  }

  return (
    <section className="flex flex-col overflow-hidden rounded-jn-card border border-jn-line bg-jn-surface shadow-jn-surface">
      {/* 厂商卡片头部 */}
      <div className="flex min-h-[60px] flex-wrap items-center gap-3 py-2 pr-4 pl-4">
        <button
          type="button"
          aria-expanded={open}
          onClick={onToggleOpen}
          className="flex min-w-[240px] flex-1 cursor-pointer items-center gap-3 rounded-[12px] px-1.5 py-1 -ml-1.5 text-left outline-none transition-colors hover:bg-jn-well/70"
        >
          <Icon name={open ? "expand" : "next"} size="sm" className="shrink-0 text-jn-text-3" />
          <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-[13px] bg-jn-well">
            <PlatformLogo platform={pool.platform} size={24} />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="flex flex-wrap items-center gap-1.5">
              <span className="truncate text-[14.5px] font-bold text-jn-text">{pool.vendor_name}</span>
              {pool.is_default && <Tag>默认兜底</Tag>}
              <Count tone={pool.channels.length > 1 ? "primary" : "neutral"}>{channelSummaryLabel}</Count>
            </span>
            <span className="truncate text-[11.5px] text-jn-text-3">
              <PoolMetricSummary connection={primaryConnection} />
              已开启 {enabledCount} / {totalModels} 个模型
              {pool.is_default ? "（未带前缀的模型请求默认走这里）" : ""}
            </span>
          </span>
        </button>

        {pool.platform === "zcode" && <ZcodeInlineFreeToggle busy={busy} run={run} />}

        {!open && <StatusPill tone={healthTone}>{healthText}</StatusPill>}

        {open ? (
          <>
            {canFetchUpstream && (
              <Button
                kind="ghost"
                size="sm"
                icon="refresh"
                loading={refreshing}
                disabled={busy}
                onClick={onRefreshModels}
              >
                拉取模型
              </Button>
            )}
            {!pool.is_default && pool.channels[0] && (
              <Button
                kind="ghost"
                size="sm"
                disabled={busy}
                onClick={() => void run(() => gatewayApi.setDefaultSource(pool.channels[0].connection_id), `已将 ${pool.vendor_name} 设为默认兜底`)}
              >
                设为默认兜底
              </Button>
            )}
            <Button kind="ghost" size="sm" icon="add" disabled={busy} onClick={onAddSameVendor}>
              {pool.kind === "api" ? "加 Key" : "添加订阅"}
            </Button>
          </>
        ) : (
          <Button kind="ghost" size="sm" icon="external" onClick={onManage}>
            账号管理
          </Button>
        )}
      </div>

      {/* ZCode 客户端版本过新告警（仅当超前时展示） */}
      {pool.platform === "zcode" && <ZcodeVersionBanner />}

      {/* 展开区：账号顺序 + 开启模型 */}
      <Collapse open={open}>
        <div className="flex flex-col gap-3 border-t border-jn-line/60 px-4 pt-3 pb-3.5">
          {/* 1 · 使用先后顺序 */}
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[12px] font-bold text-jn-text">使用先后顺序</span>
              <span className="text-[11px] text-jn-text-3">
                默认先用第 1 个，没额度或限流自动换下一个；点「优先用它」可调到第 1 位
              </span>
            </div>
            <div className={cn(
              "grid grid-cols-1 gap-2",
              pool.channels.length === 2 ? "@[640px]:grid-cols-2" : pool.channels.length >= 3 ? "@[760px]:grid-cols-3" : "",
            )}>
              {pool.channels.map((ch, idx) => (
                <ChannelOrderCard
                  key={ch.connection_id}
                  channel={ch}
                  index={idx}
                  connection={connections.find((c) => c.id === ch.connection_id) ?? null}
                  busy={busy}
                  onPrioritize={() => void run(() => gatewayApi.poolPrioritize(ch.connection_id), `已将「${ch.name}」设为第 1 优先`)}
                  onRestoreCooldown={() => void run(() => gatewayApi.poolRestoreCooldown(ch.connection_id), `已恢复「${ch.name}」参与调度`)}
                  onOpenAccount={() => onOpenConnection(ch.connection_id)}
                />
              ))}
            </div>
          </div>

          {/* 2 · 开启的模型 */}
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[12px] font-bold text-jn-text">开启的模型</span>
              <Count>{`${enabledCount} / ${totalModels}`}</Count>
              <span className="min-w-0 flex-1" />
              {totalModels > 0 && (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void run(
                      () => gatewayApi.poolSetAllModels(pool.pool_slug, enabledCount < totalModels),
                      enabledCount < totalModels ? "已全选开启" : "已全部取消勾选",
                    )}
                    className="text-[11.5px] font-semibold text-jn-primary-ink hover:underline disabled:opacity-45"
                  >
                    {enabledCount < totalModels ? "全选" : "全不选"}
                  </button>
                  <span className="text-[11.5px] text-jn-text-3">·</span>
                  <button
                    type="button"
                    onClick={onToggleOnlyEnabled}
                    className={cn(
                      "text-[11.5px] font-medium hover:text-jn-text",
                      onlyEnabled ? "font-semibold text-jn-primary-ink" : "text-jn-text-2",
                    )}
                  >
                    {onlyEnabled ? "查看全部模型" : "只看已开启"}
                  </button>
                </>
              )}
            </div>

            {visibleModels.length === 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] bg-jn-well px-3.5 py-3 text-[12px] text-jn-text-3">
                <span>
                  {totalModels === 0
                    ? "尚未拉到模型清单：可手动拉取上游提供的模型，或在下方直接输入模型名添加。"
                    : "当前筛选下没有模型。"}
                </span>
                {totalModels === 0 && canFetchUpstream && (
                  <Button kind="soft" size="sm" icon="refresh" loading={refreshing} disabled={busy} onClick={onRefreshModels}>
                    拉取上游模型
                  </Button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2 @[680px]:grid-cols-2">
                {visibleModels.map((m) => (
                  <PoolModelCell
                    key={m.model}
                    poolSlug={pool.pool_slug}
                    model={m}
                    busy={busy}
                    onToggle={(next) => void run(() => gatewayApi.poolSetModelEnabled(pool.pool_slug, m.model, next))}
                  />
                ))}
              </div>
            )}

            {/* 行内手动补充模型（S-01） */}
            <form
              className="flex h-9 items-center gap-2 rounded-[11px] bg-jn-well pr-1.5 pl-3"
              onSubmit={(e) => {
                e.preventDefault()
                void submitManual()
              }}
            >
              <Icon name="add" size="sm" className="shrink-0 text-jn-text-3" />
              <input
                value={manualDraft}
                disabled={busy}
                onChange={(e) => onManualDraft(e.target.value)}
                placeholder="接口没列出新模型？直接输入模型名添加（例如 deepseek-v4-lite）"
                aria-label={`向 ${pool.vendor_name} 手动添加模型`}
                spellCheck={false}
                className="min-w-0 flex-1 bg-transparent font-mono text-[11.5px] text-jn-text outline-none placeholder:font-sans placeholder:text-jn-text-3"
              />
              <Button kind="soft" size="sm" type="submit" disabled={busy || !manualDraft.trim()}>
                添加
              </Button>
            </form>
          </div>
        </div>
      </Collapse>
    </section>
  )
}

function ChannelOrderCard({
  channel,
  index,
  connection,
  busy,
  onPrioritize,
  onRestoreCooldown,
  onOpenAccount,
}: {
  channel: VendorPoolChannelDto
  index: number
  connection: Connection | null
  busy: boolean
  onPrioritize: () => void
  onRestoreCooldown: () => void
  onOpenAccount: () => void
}) {
  const queries = connection ? accountQueries(connection) : { quota: null, balance: null }
  const quota = useQuota(queries.quota, false, Boolean(isTauri && queries.quota))
  const balance = useBalance(isTauri ? queries.balance : null, Boolean(isTauri && queries.balance))

  const coolingSecs = channel.cooldown_remaining_ms > 0 ? Math.ceil(channel.cooldown_remaining_ms / 1000) : 0
  const broken = channel.status === "expired" || channel.status === "invalid"
  const primary = index === 0 && coolingSecs === 0 && !broken

  const statusTone: StatusTone = broken
    ? "danger"
    : coolingSecs > 0
      ? "warning"
      : primary
        ? "success"
        : "neutral"
  const statusLabel = broken
    ? "登录失效"
    : coolingSecs > 0
      ? `限流冷却 ${coolingSecs >= 60 ? `${Math.ceil(coolingSecs / 60)}m` : `${coolingSecs}s`}`
      : primary
        ? "当前优先"
        : "顺位候补"

  let metric = channel.masked || channel.account_email || "已就绪"
  if (channel.kind === "api" && balance.state?.state === "ok" && typeof balance.state.balance === "number") {
    metric = `余额 ${formatMoney(balance.state.balance, balance.state.currency)}${channel.masked ? ` · ${channel.masked}` : ""}`
  } else if (channel.kind === "auth" && quota.state?.state === "ok") {
    const win = quota.state.windows.find((w) => typeof w.used_percent === "number")
    if (win && typeof win.used_percent === "number") {
      metric = `剩余 ${Math.round(remainingPercent(win.used_percent))}%${channel.account_email ? ` · ${channel.account_email}` : ""}`
    }
  }

  return (
    <div
      className={cn(
        "flex flex-col gap-1.5 rounded-[14px] border px-3 py-2.5",
        primary ? "border-jn-primary-soft bg-jn-primary-wash" : "border-jn-line bg-jn-well",
      )}
    >
      <div className="flex items-center gap-1.5">
        <span className={cn("text-[12.5px] font-bold", primary ? "text-jn-primary-ink" : "text-jn-text-3")}>
          {rankBadge(index)}
        </span>
        <span className="min-w-0 flex-1 truncate text-[12.5px] font-bold text-jn-text" title={channel.name}>
          {channel.name}
        </span>
        <StatusPill tone={statusTone}>{statusLabel}</StatusPill>
      </div>
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="min-w-0 truncate font-mono text-jn-text-3" title={metric}>{metric}</span>
        {broken ? (
          <button type="button" onClick={onOpenAccount} className="shrink-0 font-semibold text-jn-danger hover:underline">
            去重登 →
          </button>
        ) : coolingSecs > 0 ? (
          <button type="button" disabled={busy} onClick={onRestoreCooldown} className="shrink-0 font-semibold text-jn-primary-ink hover:underline disabled:opacity-45">
            立即恢复
          </button>
        ) : index > 0 ? (
          <button type="button" disabled={busy} onClick={onPrioritize} className="shrink-0 font-semibold text-jn-primary-ink hover:underline disabled:opacity-45">
            优先用它
          </button>
        ) : null}
      </div>
    </div>
  )
}

function PoolModelCell({
  poolSlug,
  model,
  busy,
  onToggle,
}: {
  poolSlug: string
  model: VendorPoolDto["models"][number]
  busy: boolean
  onToggle: (next: boolean) => void
}) {
  const toast = useToast()
  const fullId = `${poolSlug}/${model.model}`
  const metaParts: string[] = []
  if (model.context_window) metaParts.push(`上下文 ${Math.round(model.context_window / 1000)}K`)
  if (model.avg_duration_ms !== null) {
    metaParts.push(model.avg_duration_ms >= 1000 ? `${(model.avg_duration_ms / 1000).toFixed(1)}s` : `${model.avg_duration_ms}ms`)
  }
  if (!model.enabled) metaParts.push("未开启")

  const copy = () => {
    void navigator.clipboard.writeText(fullId)
      .then(() => toast.success("已复制模型 ID", fullId))
      .catch(() => toast.danger("复制失败", "请手动选中复制"))
  }

  return (
    <div
      onClick={() => { if (!busy) onToggle(!model.enabled) }}
      className={cn(
        "jn-interactive flex h-[38px] cursor-pointer items-center gap-2 rounded-[12px] border pr-2 pl-3",
        model.enabled
          ? "border-jn-primary-soft bg-jn-primary-wash"
          : "border-transparent bg-jn-well hover:bg-jn-track/60",
      )}
    >
      <span onClick={(e) => e.stopPropagation()}>
        <Checkbox
          checked={model.enabled}
          disabled={busy}
          aria-label={`开启 ${fullId}`}
          onChange={(checked) => onToggle(checked)}
        />
      </span>
      <code
        className={cn("min-w-0 flex-1 truncate font-mono text-[12px] text-jn-text", model.enabled ? "font-semibold" : "font-medium")}
        title={model.label ? `${model.label} (${fullId})` : fullId}
      >
        {model.model}
      </code>
      {metaParts.length > 0 && (
        <span className="shrink-0 text-[11px] text-jn-text-3">{metaParts.join(" · ")}</span>
      )}
      <span onClick={(e) => e.stopPropagation()}>
        <IconButton icon="copy" label={`复制 ${fullId}`} size="sm" kind="ghost" onClick={copy} />
      </span>
    </div>
  )
}

function PoolMetricSummary({ connection }: { connection: Connection | null }) {
  const queries = connection ? accountQueries(connection) : { quota: null, balance: null }
  const quota = useQuota(queries.quota, false, Boolean(isTauri && queries.quota))
  const balance = useBalance(isTauri ? queries.balance : null, Boolean(isTauri && queries.balance))

  if (!connection) return null
  if (connection.kind === "api" && balance.state?.state === "ok" && typeof balance.state.balance === "number") {
    return <>可用余额 {formatMoney(balance.state.balance, balance.state.currency)} · </>
  }
  if (connection.kind === "auth" && quota.state?.state === "ok") {
    const first = quota.state.windows.find((w) => typeof w.used_percent === "number")
    if (first && typeof first.used_percent === "number") {
      return <>最高剩余 {Math.round(remainingPercent(first.used_percent))}% · </>
    }
  }
  return null
}

/** S-01 内嵌在 ZCode 厂商卡头部的「先用免费 Start Plan」胶囊勾选条 */
function ZcodeInlineFreeToggle({
  busy,
  run,
}: {
  busy: boolean
  run: (work: () => Promise<unknown>, ok?: string) => Promise<boolean>
}) {
  const [on, setOn] = useState<boolean | null>(null)
  useEffect(() => {
    if (!isTauri) return
    invoke<AppSettings>("get_settings").then((s) => setOn(Boolean(s.zcode_free_first))).catch(() => setOn(null))
  }, [])
  if (on === null) return null

  const toggle = () => {
    if (busy) return
    const next = !on
    setOn(next)
    void run(
      () => settingsApi.zcodeFreeFirstSet(next),
      next ? "ZCode 改为先试免费 Start Plan" : "ZCode 改为先走 Coding Plan",
    ).then((ok) => { if (!ok) setOn(!next) })
  }

  return (
    <button
      type="button"
      disabled={busy}
      onClick={toggle}
      className={cn(
        "jn-interactive flex h-8.5 items-center gap-2 rounded-full px-3 text-[11.5px] font-semibold",
        on ? "bg-jn-primary-wash text-jn-primary-ink" : "bg-jn-well text-jn-text-2 hover:text-jn-text",
      )}
    >
      <span onClick={(e) => e.stopPropagation()}>
        <Checkbox checked={on} disabled={busy} aria-label="ZCode 先用免费 Start Plan" onChange={toggle} />
      </span>
      <span>先用免费 Start Plan，用完再走 Coding Plan</span>
    </button>
  )
}

function ZcodeVersionBanner() {
  const [version, setVersion] = useState<{ installed: string | null; expected: string; newer: boolean } | null>(null)
  useEffect(() => {
    if (!isTauri) return
    invoke<{ installed: string | null; expected: string; newer: boolean }>("zcode_version_check")
      .then(setVersion)
      .catch(() => setVersion(null))
  }, [])
  if (!version?.newer) return null
  return (
    <div className="px-4 pb-2">
      <Banner tone="danger">
        本机 ZCode {version.installed} 比 Jolu 适配的 {version.expected} 新：免费 Start Plan 可能被服务商拒绝（405 / 3012），等待 Jolu 更新适配。
      </Banner>
    </div>
  )
}
