import { useCallback, useEffect, useMemo, useState } from "react"
import { cn } from "@/lib/utils"
import { isTauri, listenEvent } from "@/lib/api"
import { EVENTS } from "@/lib/events"
import { mcpApi, type McpOverviewDto, type McpServerViewDto } from "@/lib/mcpApi"
import {
  EMPTY_MCP_FILTERS,
  MCP_TRANSPORT_FILTER_OPTIONS,
  filterMcpServers,
  hasMcpFilters,
  mcpRowStatus,
  mcpStats,
  mcpTargetSummary,
  mcpTransportLabel,
  type McpFilters,
} from "@/lib/mcpManager"
import { useToast } from "@/components/ui/Toast"
import { MenuFilter } from "@/components/usage/usageControls"
import { LoadingSurface } from "@/components/ui/LoadingSurface"
import { Icon, type IconName } from "@/icons"
import { Button, IconButton, Input, PageActions, StatusPill, Switch } from "@/ui"
import { McpDetailDrawer } from "./McpDetailDrawer"
import { McpImportDialog } from "./McpImportDialog"

function rowIcon(server: McpServerViewDto): { name: IconName; tone: string } {
  if (server.builtin) return { name: "search", tone: "bg-jn-primary-soft text-jn-primary-ink" }
  if (server.attention_count > 0) return { name: "database", tone: "bg-jn-warning-soft text-jn-warning" }
  if (!server.enabled) return { name: "openFolder", tone: "bg-jn-well text-jn-text-3" }
  if (server.transport === "http" || server.transport === "sse") return { name: "globe", tone: "bg-jn-info-soft text-jn-info" }
  return { name: "terminal", tone: "bg-jn-well text-jn-text-2" }
}

/**
 * 扩展与工具 · MCP 工具主视图（M-01 / M-04）：
 * 与 Skills 管理同款的极简视觉节奏——1 行筛选 + 3 张汇总卡 + 1 张清爽列表，
 * 复杂配置、8 Agent 分发与 Diff 预览全部收进右侧浮层抽屉。
 */
export function McpToolsView({ active }: { active: boolean }) {
  const toast = useToast()
  const [data, setData] = useState<McpOverviewDto | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [filters, setFilters] = useState<McpFilters>(EMPTY_MCP_FILTERS)
  const [busyToggle, setBusyToggle] = useState<Set<string>>(new Set())

  const [drawerOpen, setDrawerOpen] = useState(false)
  const [editingName, setEditingName] = useState<string | null>(null)
  const [importOpen, setImportOpen] = useState(false)

  const load = useCallback((silent = false) => {
    if (!silent) setRefreshing(true)
    mcpApi
      .overview()
      .then((res) => {
        setData(res)
        setError(null)
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : String(err))
      })
      .finally(() => {
        setLoading(false)
        setRefreshing(false)
      })
  }, [])

  useEffect(() => {
    if (!active) return
    load(true)
    if (!isTauri) return
    let stopped = false
    let unlisten = () => {}
    void listenEvent(EVENTS.LIBRARY_CHANGED, () => {
      if (!stopped) load(true)
    }).then((off) => {
      if (stopped) off()
      else unlisten = off
    })
    return () => {
      stopped = true
      unlisten()
    }
  }, [active, load])

  const servers = useMemo(() => data?.servers ?? [], [data])
  const agents = useMemo(() => data?.agents ?? [], [data])
  const visible = useMemo(() => filterMcpServers(servers, filters), [servers, filters])
  const stats = useMemo(() => mcpStats(servers), [servers])
  const filtered = hasMcpFilters(filters)

  const editingServer = useMemo(
    () => (editingName ? servers.find((s) => s.name === editingName) ?? null : null),
    [editingName, servers],
  )

  const agentOptions = useMemo(
    () => [{ value: "all", label: "全部 Agent" }, ...agents.map((a) => ({ value: a.id, label: a.label }))],
    [agents],
  )

  const openEdit = (server: McpServerViewDto) => {
    setEditingName(server.name)
    setDrawerOpen(true)
  }

  const openCreate = () => {
    setEditingName(null)
    setDrawerOpen(true)
  }

  const handleToggleEnabled = async (server: McpServerViewDto, nextEnabled: boolean) => {
    setBusyToggle((prev) => new Set(prev).add(server.name))
    try {
      const res = await mcpApi.setEnabled(server.name, nextEnabled)
      setData((prev) =>
        prev
          ? { ...prev, servers: prev.servers.map((s) => (s.name === res.server.name ? res.server : s)) }
          : prev,
      )
      toast.success(
        nextEnabled ? `已启用 ${server.name}` : `已停用 ${server.name}`,
        nextEnabled ? "已恢复同步到已勾选的 Agent（写入前已自动备份）" : "已从对应 Agent 移除条目，勾选目标已保留",
      )
    } catch (err) {
      toast.danger(nextEnabled ? "启用失败" : "停用失败", err instanceof Error ? err.message : String(err))
    } finally {
      setBusyToggle((prev) => {
        const next = new Set(prev)
        next.delete(server.name)
        return next
      })
    }
  }

  return (
    <div className="flex w-full flex-col gap-3.5">
      <PageActions active={active}>
        <Button kind="ghost" size="sm" icon="download" onClick={() => setImportOpen(true)}>
          从本机导入
        </Button>
        <Button kind="primary" size="sm" icon="add" onClick={openCreate}>
          添加 MCP
        </Button>
      </PageActions>

      {/* 工具条 */}
      <div className="flex flex-wrap items-center gap-2">
        <MenuFilter
          trailingChevron
          label="Agent 筛选"
          value={filters.agent}
          options={agentOptions}
          onChange={(v) => setFilters((f) => ({ ...f, agent: v }))}
        />
        <MenuFilter
          trailingChevron
          label="连接方式筛选"
          value={filters.transport}
          options={[...MCP_TRANSPORT_FILTER_OPTIONS]}
          onChange={(v) => setFilters((f) => ({ ...f, transport: v as McpFilters["transport"] }))}
        />
        <div className="relative min-w-[200px] max-w-[300px] flex-1">
          <Input
            size="md"
            icon="search"
            value={filters.search}
            onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
            placeholder="搜索名称、用途或目标 Agent"
            aria-label="搜索 MCP 工具"
            className="bg-jn-surface shadow-jn-surface"
          />
          {filters.search && (
            <button
              type="button"
              aria-label="清除搜索"
              onClick={() => setFilters((f) => ({ ...f, search: "" }))}
              className="absolute top-1/2 right-2.5 grid size-5 -translate-y-1/2 place-items-center rounded-full text-jn-text-3 hover:bg-jn-well hover:text-jn-text"
            >
              <Icon name="close" size="xs" />
            </button>
          )}
        </div>
        <span className="flex-1" />
        <IconButton
          kind="surface"
          size="md"
          icon="refresh"
          label="重新扫描配置状态"
          disabled={refreshing}
          onClick={() => load(false)}
        />
      </div>

      {/* 3 张轻盈汇总卡 */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <McpStatCard
          icon="blocks"
          tone="neutral"
          value={data ? stats.total : null}
          label="已收录"
          note={data ? `内置 ${stats.builtinCount} · 自定义 ${stats.customCount}` : "正在读取库内条目"}
        />
        <McpStatCard
          icon="success"
          tone="primary"
          value={data ? stats.enabledCount : null}
          label="运行中"
          note={data ? `已分发至 ${stats.syncedAgentsCount} 个 Agent` : "同步状态加载中"}
        />
        <McpStatCard
          icon="warning"
          tone={stats.attentionCount > 0 ? "warning" : "neutral"}
          value={data ? stats.attentionCount : null}
          label="待留意"
          note={data ? stats.attentionNote : "正在核对配置哈希"}
        />
      </div>

      {error && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-[14px] bg-jn-danger-soft px-4 py-2.5 text-xs text-jn-danger">
          <span className="min-w-0 truncate">读取 MCP 配置失败：{error}</span>
          <Button size="sm" kind="danger" onClick={() => load(false)}>重试</Button>
        </div>
      )}

      {/* 列表卡 */}
      {!data && loading ? (
        <LoadingSurface layout="table" label="正在读取 MCP 工具库" />
      ) : (
        <section className="flex flex-col gap-2 rounded-jn-card border border-jn-line bg-jn-surface px-[18px] pt-3.5 pb-4 shadow-jn-surface">
          <div className="hidden h-[30px] items-center gap-3 px-3 text-xs font-medium text-jn-text-3 md:flex">
            <span className="min-w-0 flex-1">MCP 工具</span>
            <span className="w-[92px] shrink-0">连接方式</span>
            <span className="w-[174px] shrink-0">同步目标</span>
            <span className="w-[118px] shrink-0">状态</span>
            <span className="w-[58px] shrink-0">启用</span>
            <span className="w-[100px] shrink-0" />
          </div>

          {visible.length === 0 ? (
            <div className="flex flex-col items-start gap-2.5 rounded-[16px] bg-jn-well px-5 py-6">
              <span className="text-[13px] font-semibold text-jn-text">
                {filtered ? "没有匹配的 MCP 工具" : "尚未收录 MCP 工具"}
              </span>
              <span className="text-xs text-jn-text-3">
                {filtered ? "试试清空筛选条件，或更换关键词。" : "可从本机已有 Agent 导入，或直接添加一个新的 MCP 工具。"}
              </span>
              {filtered ? (
                <Button kind="ghost" size="sm" icon="retry" onClick={() => setFilters(EMPTY_MCP_FILTERS)}>
                  清空筛选
                </Button>
              ) : (
                <div className="flex gap-2">
                  <Button kind="ghost" size="sm" icon="download" onClick={() => setImportOpen(true)}>从本机导入</Button>
                  <Button kind="primary" size="sm" icon="add" onClick={openCreate}>添加 MCP</Button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-1.5" data-mcp-list>
              {visible.map((server, idx) => {
                const alt = idx % 2 === 0
                const iconMeta = rowIcon(server)
                const status = mcpRowStatus(server)
                const targetInfo = mcpTargetSummary(server)
                const busy = busyToggle.has(server.name)

                return (
                  <div
                    key={server.name}
                    onClick={() => openEdit(server)}
                    className={cn(
                      "group flex min-h-[62px] cursor-pointer items-center gap-3 rounded-[16px] px-3 py-2 transition-colors",
                      alt ? "bg-jn-well hover:bg-jn-well/80" : "bg-jn-surface hover:bg-jn-well/50",
                    )}
                  >
                    {/* 名称与简介 */}
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <span
                        aria-hidden
                        className={cn(
                          "grid size-[34px] shrink-0 place-items-center rounded-[11px]",
                          alt ? "bg-jn-surface" : iconMeta.tone,
                          alt && (server.builtin ? "text-jn-primary-ink" : server.attention_count > 0 ? "text-jn-warning" : "text-jn-text-2"),
                        )}
                      >
                        <Icon name={iconMeta.name} size="sm" />
                      </span>
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <span className={cn("truncate text-[13.5px] font-semibold", server.enabled ? "text-jn-text" : "text-jn-text-2")}>
                          {server.name}
                        </span>
                        <span className="truncate text-[11.5px] text-jn-text-3">
                          {server.note || (server.transport === "stdio" ? `${server.command} ${server.args.join(" ")}` : server.url)}
                        </span>
                      </div>
                    </div>

                    {/* 连接方式 */}
                    <span className={cn("hidden w-[92px] shrink-0 text-[12.5px] font-medium md:inline", server.enabled ? "text-jn-text-2" : "text-jn-text-3")}>
                      {mcpTransportLabel(server)}
                    </span>

                    {/* 同步目标 */}
                    <div className="hidden w-[174px] shrink-0 items-center gap-1.5 md:flex">
                      {targetInfo.dots.length > 0 && (
                        <span className="flex items-center gap-1" aria-hidden>
                          {targetInfo.dots.map((dotClass, i) => (
                            <span key={i} className={cn("size-[7px] rounded-full", dotClass)} />
                          ))}
                        </span>
                      )}
                      <span className={cn("truncate text-xs font-medium", targetInfo.muted ? "text-jn-text-3" : "text-jn-text-2")}>
                        {targetInfo.text}
                      </span>
                    </div>

                    {/* 状态 */}
                    <div className="w-[118px] shrink-0">
                      <StatusPill tone={status.tone}>{status.label}</StatusPill>
                    </div>

                    {/* 启用开关 */}
                    <div className="w-[58px] shrink-0" onClick={(e) => e.stopPropagation()}>
                      <Switch
                        checked={server.enabled}
                        disabled={busy}
                        aria-label={`启用 ${server.name}`}
                        onChange={(checked) => void handleToggleEnabled(server, checked)}
                      />
                    </div>

                    {/* 操作 */}
                    <div className="flex w-[100px] shrink-0 items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                      <Button
                        kind={status.actionLabel === "处理" ? "soft" : "ghost"}
                        size="sm"
                        className={status.actionLabel === "配置" && alt ? "bg-jn-surface hover:bg-jn-surface/80" : undefined}
                        onClick={() => openEdit(server)}
                      >
                        {status.actionLabel}
                      </Button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {/* 列表底注 */}
          <footer className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-jn-line px-2 pt-3 text-[11.5px] text-jn-text-3">
            <span className="flex items-center gap-1.5">
              <Icon name="shield" size="xs" className="shrink-0" />
              <span>仅管理全局配置 · 凭证仅使用环境变量引用 · 写入前自动备份</span>
            </span>
            <span>支持 Claude Code、Codex 等 {agents.length || 8} 个工具{!isTauri && " · 示例数据"}</span>
          </footer>
        </section>
      )}

      <McpDetailDrawer
        open={drawerOpen}
        server={editingServer}
        agents={agents}
        backupDir={data?.backup_dir ?? "gateway-backups/"}
        onClose={() => setDrawerOpen(false)}
        onChanged={() => load(true)}
      />

      <McpImportDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={() => load(true)}
      />
    </div>
  )
}

function McpStatCard({
  icon,
  tone,
  value,
  label,
  note,
}: {
  icon: IconName
  tone: "neutral" | "primary" | "warning"
  value: number | null
  label: string
  note: string
}) {
  const iconBox = tone === "primary"
    ? "bg-jn-primary-soft text-jn-primary-ink"
    : tone === "warning"
      ? "bg-jn-warning-soft text-jn-warning"
      : "bg-jn-well text-jn-text-2"
  return (
    <section className="flex min-h-[82px] items-center gap-3.5 rounded-jn-card border border-jn-line bg-jn-surface px-[18px] py-3.5 shadow-jn-surface">
      <span aria-hidden className={cn("grid size-[42px] shrink-0 place-items-center rounded-[14px]", iconBox)}>
        <Icon name={icon} size="lg" />
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="flex items-baseline gap-1.5">
          <span className={cn("tnum font-mono text-[22px] font-bold leading-none", tone === "warning" ? "text-jn-warning" : "text-jn-text")}>
            {value ?? "—"}
          </span>
          <span className="text-[12.5px] font-medium text-jn-text-2">{label}</span>
        </span>
        <span className="truncate text-[11.5px] text-jn-text-3">{note}</span>
      </span>
    </section>
  )
}
