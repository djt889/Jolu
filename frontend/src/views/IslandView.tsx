/**
 * 灵动岛页 —— 设计稿 `docs/ui/jolu-new.pen` A3（I-01 / I-02 / I-03 / I-04 / I-01-M）。
 *
 * 两级信息架构：
 * - 一级页：顶部总控条 + 经典卡片 / 胶囊灵动岛双大活体动效演示卡片 + 底部共享分身摘要条；
 * - 二级页：融合顶栏 + 顶部宽幅沉浸舞台 + 下方 Bento 调音台（胶囊 3 分段，经典极简双栏）。
 */
import { useEffect, useState } from "react"
import { isTauri, resolveIslandLinkage, type AppSettings, type IslandLinkageDto, type IslandStyle } from "@/lib/api"
import {
  capsuleBotAnyEnabled,
  capsuleBotToggleAllPatch,
  capsuleDefaultLinkagePatch,
  capsulePresetLabel,
  capsulePresetPatch,
  detectCapsulePreset,
  type CapsulePresetId,
} from "@/lib/islandPresets"
import { IGNORED_UNREGISTERED_STORAGE_KEY, readIgnoredUnregistered, writeIgnoredUnregistered } from "@/lib/islandDynamicFollow"
import { cn } from "@/lib/utils"
import { useSettings } from "@/hooks/useSettings"
import { useToast } from "@/components/ui/Toast"
import { ContentTransition, LoadingSurface } from "@/components/ui/LoadingSurface"
import {
  CapsuleHubDemoStage,
  CapsuleStudioStage,
  ClassicHubDemoStage,
  ClassicStudioStage,
  MiniCapsuleAvatar,
  SectionCard,
  type CapsuleStudioState,
  type ClassicStudioState,
} from "@/components/island/IslandDemoStages"
import { IslandActionButton, IslandClonesStrip, IslandClonesTable, MAX_ISLANDS } from "@/components/island/IslandClonesCard"
import {
  BotExpressionStrip,
  CapsulePresetCards,
  CompactSwitchRow,
  SculptedOpacitySlider,
  SmartFollowBody,
  TactileToggleTile,
} from "@/components/island/IslandSettingsControls"
import { Icon } from "@/icons"
import { Collapse, TactileButton } from "@/motion"
import { Banner, Button, PageActions, Select, StatusPill, Switch, type SelectOption } from "@/ui"

type IslandRoute = "hub" | "capsule" | "classic"
type CapsuleTab = "appearance" | "flow" | "linkage"

const WARN_OPTIONS: SelectOption[] = [
  { value: "70", label: "预警 70%" },
  { value: "75", label: "预警 75%" },
  { value: "80", label: "预警 80%" },
  { value: "85", label: "预警 85%" },
  { value: "90", label: "预警 90%" },
]

const REFRESH_OPTIONS: SelectOption[] = [1, 5, 15, 30].map((n) => ({ value: String(n), label: `${n} 分钟` }))

export function IslandView() {
  const toast = useToast()
  const cfg = useSettings()
  const s = cfg.settings
  const disabled = !cfg.ready
  const linkage = resolveIslandLinkage(s.island_linkage)
  const activeStyle: IslandStyle = s.island_style === "capsule" ? "capsule" : "classic"

  const [route, setRoute] = useState<IslandRoute>("hub")
  const [capsuleTab, setCapsuleTab] = useState<CapsuleTab>("appearance")
  const [capsulePreviewState, setCapsulePreviewState] = useState<CapsuleStudioState>("route")
  const [classicPreviewState, setClassicPreviewState] = useState<ClassicStudioState>("collapsed")
  const [classicClonesOpen, setClassicClonesOpen] = useState(false)

  const [ignoredCount, setIgnoredCount] = useState(() => readIgnoredUnregistered().size)
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === null || event.key === IGNORED_UNREGISTERED_STORAGE_KEY) {
        setIgnoredCount(readIgnoredUnregistered().size)
      }
    }
    window.addEventListener("storage", sync)
    return () => window.removeEventListener("storage", sync)
  }, [])

  const clearIgnoredUnregistered = () => {
    writeIgnoredUnregistered(new Set())
    setIgnoredCount(0)
    toast.success("已恢复未收录凭证提醒")
  }

  const openCapsule = (tab: CapsuleTab = "appearance") => {
    setCapsuleTab(tab)
    setCapsulePreviewState(tab === "flow" ? "theater" : "route")
    setRoute("capsule")
  }

  const openClassic = (expandClones = false) => {
    setClassicClonesOpen(expandClones)
    setRoute("classic")
  }

  const switchCapsuleTab = (tab: CapsuleTab) => {
    setCapsuleTab(tab)
    if (tab === "flow") setCapsulePreviewState("theater")
    else if (tab === "appearance") setCapsulePreviewState("route")
  }

  const activateStyle = (style: IslandStyle) => {
    if (activeStyle === style) return
    void cfg.setIslandStyle(style).then((ok) => {
      if (ok) toast.success(style === "capsule" ? "已切换为胶囊灵动岛" : "已切换为经典卡片")
    })
  }

  const restoreStyleDefaults = async (style: IslandStyle) => {
    await cfg.setDisplayPreferences({
      island_opacity: 100,
      island_scale: 100,
      ...(style === "classic" ? { island_shrink_scale: 100 } : {}),
    })
    if (style === "capsule") {
      await cfg.setIslandHorizontalDockFull(true)
      await cfg.setIslandLinkage(capsuleDefaultLinkagePatch())
      toast.success("已恢复胶囊灵动岛默认配置")
    } else {
      toast.success("已恢复经典卡片默认外观")
    }
  }

  return (
    <div className="@container flex w-full flex-col gap-3.5">
      <PageActions>
        <IslandActionButton action="reset_layout" icon="scan" label="重置位置" done="已重置窗口位置" />
        {route === "hub" ? (
          <Button
            kind="ghost"
            size="sm"
            icon="refresh"
            loading={cfg.loading && cfg.ready}
            disabled={cfg.loading || cfg.saving}
            onClick={() => void cfg.reload()}
          >
            重新读取
          </Button>
        ) : (
          <Button
            kind="ghost"
            size="sm"
            icon="retry"
            disabled={disabled || cfg.saving}
            onClick={() => void restoreStyleDefaults(route)}
          >
            恢复默认
          </Button>
        )}
      </PageActions>

      {cfg.error && (
        <Banner
          tone="danger"
          action={
            <Button kind="ghost" size="sm" disabled={cfg.loading || cfg.saving} onClick={() => void cfg.reload()}>
              重新读取
            </Button>
          }
        >
          {cfg.error}
        </Banner>
      )}

      <ContentTransition identity={`${cfg.ready}:${route}`}>
        {cfg.loading && !cfg.ready ? (
          <LoadingSurface layout="island" label="正在读取灵动岛配置" />
        ) : route === "hub" ? (
          <IslandHubView
            settings={s}
            linkage={linkage}
            activeStyle={activeStyle}
            ready={cfg.ready}
            disabled={disabled}
            savingKey={cfg.isSaving}
            onVisibleChange={(on) => void cfg.setIslandVisible(on)}
            onDndChange={(on) => void cfg.setDnd(on)}
            onActivateStyle={activateStyle}
            onEnterCapsule={() => openCapsule("appearance")}
            onEnterClassic={() => openClassic(false)}
            onManageClones={() => (activeStyle === "capsule" ? openCapsule("linkage") : openClassic(true))}
          />
        ) : route === "capsule" ? (
          <CapsuleStudioView
            settings={s}
            linkage={linkage}
            activeStyle={activeStyle}
            ready={cfg.ready}
            disabled={disabled}
            savingKey={cfg.isSaving}
            tab={capsuleTab}
            previewState={capsulePreviewState}
            ignoredCount={ignoredCount}
            onBack={() => setRoute("hub")}
            onSwitchTab={switchCapsuleTab}
            onPreviewStateChange={setCapsulePreviewState}
            onGoClassic={() => openClassic(false)}
            onActivateCapsule={() => activateStyle("capsule")}
            onDisplayPatch={(patch) => void cfg.setDisplayPreferences(patch)}
            onTopmost={(on) => void cfg.setTopmost(on)}
            onDock={(on) => void cfg.setDockEnabled(on)}
            onHorizontalDockFull={(on) => void cfg.setIslandHorizontalDockFull(on)}
            onDnd={(on) => void cfg.setDnd(on)}
            onLinkagePatch={(patch) => void cfg.setIslandLinkage(patch)}
            onClearIgnored={clearIgnoredUnregistered}
          />
        ) : (
          <ClassicStudioView
            settings={s}
            linkage={linkage}
            activeStyle={activeStyle}
            ready={cfg.ready}
            disabled={disabled}
            savingKey={cfg.isSaving}
            previewState={classicPreviewState}
            clonesOpen={classicClonesOpen}
            ignoredCount={ignoredCount}
            onBack={() => setRoute("hub")}
            onPreviewStateChange={setClassicPreviewState}
            onToggleClones={() => setClassicClonesOpen((open) => !open)}
            onGoCapsule={() => openCapsule("appearance")}
            onActivateClassic={() => activateStyle("classic")}
            onDisplayPatch={(patch) => void cfg.setDisplayPreferences(patch)}
            onTopmost={(on) => void cfg.setTopmost(on)}
            onDock={(on) => void cfg.setDockEnabled(on)}
            onDnd={(on) => void cfg.setDnd(on)}
            onLinkagePatch={(patch) => void cfg.setIslandLinkage(patch)}
            onClearIgnored={clearIgnoredUnregistered}
          />
        )}
      </ContentTransition>
    </div>
  )
}

/** 一级页（I-01）：顶部精简总控条 + 双大卡片活体动效选择 + 底部共享分身条 */
function IslandHubView({
  settings,
  linkage,
  activeStyle,
  ready,
  disabled,
  savingKey,
  onVisibleChange,
  onDndChange,
  onActivateStyle,
  onEnterCapsule,
  onEnterClassic,
  onManageClones,
}: {
  settings: AppSettings
  linkage: IslandLinkageDto
  activeStyle: IslandStyle
  ready: boolean
  disabled: boolean
  savingKey: (key: string) => boolean
  onVisibleChange: (on: boolean) => void
  onDndChange: (on: boolean) => void
  onActivateStyle: (style: IslandStyle) => void
  onEnterCapsule: () => void
  onEnterClassic: () => void
  onManageClones: () => void
}) {
  const cloneCount = settings.island_clones.length
  const presetName = capsulePresetLabel(detectCapsulePreset(linkage))
  const statusText = !settings.island_visible
    ? "已隐藏"
    : `${activeStyle === "capsule" ? "胶囊" : "经典"}运行中 · ${cloneCount > 0 ? `本体 + ${cloneCount} 分身` : "本体已显示"}`

  return (
    <div className="flex flex-col gap-4">
      {/* 顶部总控条 */}
      <section className="flex flex-wrap items-center gap-3.5 rounded-[22px] border border-jn-line bg-jn-surface px-5 py-4 shadow-jn-surface">
        <span className="grid size-[42px] shrink-0 place-items-center rounded-[14px] bg-jn-primary-wash text-jn-primary">
          <Icon name="spark" size="lg" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-[15px] font-bold text-jn-text">显示桌面灵动岛</span>
          <span className="text-xs text-jn-text-3">控制本体与全部分身；与右上角按钮、系统托盘实时同步</span>
        </div>

        <StatusPill tone={settings.island_visible ? "success" : "neutral"}>{statusText}</StatusPill>

        <button
          type="button"
          role="switch"
          aria-checked={settings.dnd}
          disabled={disabled || savingKey("dnd")}
          onClick={() => onDndChange(!settings.dnd)}
          className={cn(
            "jn-interactive inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-medium",
            settings.dnd
              ? "border-jn-primary bg-jn-primary-wash text-jn-primary-ink"
              : "border-transparent bg-jn-well text-jn-text-2 hover:bg-jn-track/70",
          )}
        >
          <Icon name="dark" size="xs" />
          免打扰 · {settings.dnd ? "开" : "关"}
        </button>

        <Switch
          checked={settings.island_visible}
          disabled={disabled || savingKey("island_visible") || !isTauri}
          label="显示桌面灵动岛"
          onChange={onVisibleChange}
        />
      </section>

      {/* 双大卡片形态选择区 */}
      <div className="grid grid-cols-1 gap-4 @[860px]:grid-cols-2">
        {/* 左大卡：经典卡片 */}
        <article
          onClick={onEnterClassic}
          className={cn(
            "jn-interactive flex cursor-pointer flex-col gap-3.5 rounded-jn-card border bg-jn-surface p-6",
            activeStyle === "classic"
              ? "border-2 border-jn-primary shadow-[0_6px_20px_var(--jn-glow)]"
              : "border-jn-line shadow-jn-surface hover:border-jn-mint",
          )}
        >
          <header className="flex items-center gap-3">
            <span
              className={cn(
                "grid size-10 shrink-0 place-items-center rounded-[13px]",
                activeStyle === "classic" ? "bg-jn-primary-soft text-jn-primary-ink" : "bg-jn-well text-jn-text-2",
              )}
            >
              <Icon name="panelTop" size="md" />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <h3 className="text-[18px] font-bold text-jn-text">经典卡片</h3>
              <p className="text-[12.5px] text-jn-text-3">方正信息卡 · 5h / 7d 进度条一目了然</p>
            </div>
            <StatusPill tone={activeStyle === "classic" ? "success" : "neutral"}>
              {activeStyle === "classic" ? "当前使用" : "备选样式"}
            </StatusPill>
          </header>

          <ClassicHubDemoStage />

          <div className="flex flex-wrap items-center gap-2">
            {["进度条直读", "停靠条双档缩放", "零动画低打扰"].map((tag) => (
              <span
                key={tag}
                className={cn(
                  "inline-flex h-6 items-center rounded-full px-2.5 text-xs font-medium",
                  activeStyle === "classic" ? "bg-jn-primary-soft text-jn-primary-ink" : "bg-jn-well text-jn-text-2",
                )}
              >
                {tag}
              </span>
            ))}
          </div>

          <p className="text-[13px] leading-relaxed text-jn-text-2">
            适合偏好传统方正卡片、希望一眼看清精确额度百分比的用户。配置项极简，不含 Bot 动画与剧场干扰。
          </p>

          <div className="mt-auto flex flex-wrap items-center gap-2.5 border-t border-jn-line pt-4">
            <span className={cn("text-xs", activeStyle === "classic" ? "font-medium text-jn-primary-ink" : "text-jn-text-3")}>
              {activeStyle === "classic"
                ? `展开 ${settings.island_scale}% · 停靠条 ${settings.island_shrink_scale}% · 透明度 ${Math.round(settings.island_opacity)}%`
                : "仅 6 项核心设置 · 极简清爽"}
            </span>
            <span className="flex-1" />
            {activeStyle !== "classic" && (
              <Button
                kind="ghost"
                size="md"
                icon="check"
                disabled={disabled || savingKey("island_style")}
                onClick={(event) => {
                  event.stopPropagation()
                  onActivateStyle("classic")
                }}
              >
                启用经典
              </Button>
            )}
            <Button
              kind={activeStyle === "classic" ? "primary" : "soft"}
              size="md"
              icon={activeStyle === "classic" ? "sliders" : "arrowRight"}
              onClick={(event) => {
                event.stopPropagation()
                onEnterClassic()
              }}
            >
              {activeStyle === "classic" ? "进入经典设置" : "进入设置"}
            </Button>
          </div>
        </article>

        {/* 右大卡：胶囊灵动岛 */}
        <article
          onClick={onEnterCapsule}
          className={cn(
            "jn-interactive flex cursor-pointer flex-col gap-3.5 rounded-jn-card border bg-jn-surface p-6",
            activeStyle === "capsule"
              ? "border-2 border-jn-primary shadow-[0_6px_20px_var(--jn-glow)]"
              : "border-jn-line shadow-jn-surface hover:border-jn-mint",
          )}
        >
          <header className="flex items-center gap-3">
            <span
              className={cn(
                "grid size-10 shrink-0 place-items-center rounded-[13px]",
                activeStyle === "capsule" ? "bg-jn-primary-soft text-jn-primary-ink" : "bg-jn-well text-jn-text-2",
              )}
            >
              <Icon name="bot" size="md" />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <h3 className="text-[18px] font-bold text-jn-text">胶囊灵动岛</h3>
              <p className="text-[12.5px] text-jn-text-3">灵动小药丸 · Bot 表情、双环额度与实时流向</p>
            </div>
            <StatusPill tone={activeStyle === "capsule" ? "success" : "neutral"}>
              {activeStyle === "capsule" ? "当前使用" : "备选样式"}
            </StatusPill>
          </header>

          <CapsuleHubDemoStage />

          <div className="flex flex-wrap items-center gap-2">
            {["Bot 表情与双环", "实时路由流向", "一键风格预设"].map((tag) => (
              <span
                key={tag}
                className={cn(
                  "inline-flex h-6 items-center rounded-full px-2.5 text-xs font-medium",
                  activeStyle === "capsule" ? "bg-jn-primary-soft text-jn-primary-ink" : "bg-jn-well text-jn-text-2",
                )}
              >
                {tag}
              </span>
            ))}
          </div>

          <p className="text-[13px] leading-relaxed text-jn-text-2">
            占地极小的胶囊形态，Bot 视线与双色外环实时反映写入与额度水位；点进卡片可按胶囊主题预览并分组调整设置。
          </p>

          <div className="mt-auto flex flex-wrap items-center gap-2.5 border-t border-jn-line pt-4">
            <span className={cn("text-xs", activeStyle === "capsule" ? "font-medium text-jn-primary-ink" : "text-jn-text-3")}>
              预设：{presetName} · 透明度 {Math.round(settings.island_opacity)}% · {settings.always_on_top ? "置顶" : "不置顶"}
            </span>
            <span className="flex-1" />
            {activeStyle !== "capsule" && (
              <Button
                kind="ghost"
                size="md"
                icon="check"
                disabled={disabled || savingKey("island_style")}
                onClick={(event) => {
                  event.stopPropagation()
                  onActivateStyle("capsule")
                }}
              >
                启用胶囊
              </Button>
            )}
            <Button
              kind={activeStyle === "capsule" ? "primary" : "soft"}
              size="md"
              icon={activeStyle === "capsule" ? "sliders" : "arrowRight"}
              onClick={(event) => {
                event.stopPropagation()
                onEnterCapsule()
              }}
            >
              进入胶囊设置
            </Button>
          </div>
        </article>
      </div>

      {/* 底部共享分身与刷新条 */}
      <IslandClonesStrip settings={settings} ready={ready} onManage={onManageClones} />
    </div>
  )
}

/** 二级页：胶囊灵动岛主题工作台（I-02 / I-03） */
function CapsuleStudioView({
  settings,
  linkage,
  activeStyle,
  ready,
  disabled,
  savingKey,
  tab,
  previewState,
  ignoredCount,
  onBack,
  onSwitchTab,
  onPreviewStateChange,
  onGoClassic,
  onActivateCapsule,
  onDisplayPatch,
  onTopmost,
  onDock,
  onHorizontalDockFull,
  onDnd,
  onLinkagePatch,
  onClearIgnored,
}: {
  settings: AppSettings
  linkage: IslandLinkageDto
  activeStyle: IslandStyle
  ready: boolean
  disabled: boolean
  savingKey: (key: string) => boolean
  tab: CapsuleTab
  previewState: CapsuleStudioState
  ignoredCount: number
  onBack: () => void
  onSwitchTab: (tab: CapsuleTab) => void
  onPreviewStateChange: (next: CapsuleStudioState) => void
  onGoClassic: () => void
  onActivateCapsule: () => void
  onDisplayPatch: (patch: Partial<Pick<AppSettings, "island_opacity" | "island_scale" | "refresh_minutes">>) => void
  onTopmost: (on: boolean) => void
  onDock: (on: boolean) => void
  onHorizontalDockFull: (on: boolean) => void
  onDnd: (on: boolean) => void
  onLinkagePatch: (patch: Partial<IslandLinkageDto>) => void
  onClearIgnored: () => void
}) {
  const toast = useToast()
  const linkageSaving = savingKey("island_linkage")
  const activePreset = detectCapsulePreset(linkage)
  const anyBotOn = capsuleBotAnyEnabled(linkage)

  const applyPreset = (id: CapsulePresetId) => {
    onLinkagePatch(capsulePresetPatch(id))
    toast.success(`已套用「${capsulePresetLabel(id)}」预设`)
  }

  return (
    <div className="flex flex-col gap-3.5">
      {/* 融合二级顶栏 */}
      <header className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          aria-label="返回灵动岛"
          onClick={onBack}
          className="jn-interactive inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-jn-line bg-jn-surface pl-2.5 pr-3.5 text-[12.5px] font-semibold text-jn-text-2 shadow-jn-surface hover:text-jn-text"
        >
          <Icon name="arrowLeft" size="sm" />
          灵动岛
        </button>

        <div className="flex items-center gap-2.5">
          <MiniCapsuleAvatar happy={tab === "flow"} />
          <h1 className="text-[17px] font-bold text-jn-text">胶囊灵动岛</h1>
          <StatusPill tone={activeStyle === "capsule" ? "success" : "neutral"}>
            {activeStyle === "capsule" ? "使用中" : "备选样式"}
          </StatusPill>
        </div>

        <span className="hidden flex-1 @[820px]:block" />

        {/* 顶栏三段导航 */}
        <nav
          role="tablist"
          aria-label="胶囊灵动岛设置分组"
          className="inline-flex h-10 items-center gap-1 rounded-full border border-jn-line bg-jn-surface p-1 shadow-jn-surface"
        >
          {(
            [
              ["appearance", "palette", "外观与预设"],
              ["flow", "spark", "流向与互动"],
              ["linkage", "navProviders", "联动与分身"],
            ] as const
          ).map(([id, icon, label]) => {
            const active = tab === id
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSwitchTab(id)}
                className={cn(
                  "jn-interactive inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-[12.5px]",
                  active
                    ? "bg-jn-primary font-semibold text-jn-on-primary"
                    : "font-medium text-jn-text-2 hover:text-jn-text",
                )}
              >
                <Icon name={icon} size="sm" />
                {label}
              </button>
            )
          })}
        </nav>

        <span className="hidden flex-1 @[820px]:block" />

        {activeStyle !== "capsule" ? (
          <Button
            kind="primary"
            size="sm"
            icon="check"
            disabled={disabled || savingKey("island_style")}
            onClick={onActivateCapsule}
          >
            切换为胶囊样式
          </Button>
        ) : (
          <button
            type="button"
            onClick={onGoClassic}
            className="jn-interactive inline-flex h-[34px] cursor-pointer items-center gap-1.5 rounded-full bg-jn-well px-3 text-xs font-medium text-jn-text-2 hover:bg-jn-track/70 hover:text-jn-text"
          >
            <Icon name="panelTop" size="xs" />
            经典卡片
          </button>
        )}
      </header>

      {/* 顶部宽幅沉浸胶囊舞台 */}
      <CapsuleStudioStage
        settings={settings}
        linkage={linkage}
        previewState={previewState}
        onPreviewStateChange={onPreviewStateChange}
      />

      {/* 下方按分段切换的模块化 Bento 调音台 */}
      {tab === "appearance" ? (
        <div className="flex flex-col gap-3.5">
          <CapsulePresetCards
            activeId={activePreset}
            disabled={disabled || linkageSaving}
            onSelect={applyPreset}
          />

          <div className="grid grid-cols-1 gap-3.5 @[820px]:grid-cols-2">
            {/* 左卡：胶囊比例与透明度 */}
            <SectionCard
              icon="maximize2"
              title="胶囊比例与透明度"
              subtitle="调整桌面胶囊的视觉大小与背景融合度"
              className="justify-between gap-5"
            >
              <div className="flex flex-col gap-2.5">
                <span className="text-[12.5px] font-semibold text-jn-text-2">胶囊大小</span>
                <div role="radiogroup" aria-label="胶囊大小" className="grid grid-cols-3 gap-2.5">
                  {(
                    [
                      { value: 85, label: "紧凑", pillW: 42, pillH: 12 },
                      { value: 100, label: "标准", pillW: 54, pillH: 15 },
                      { value: 115, label: "大号", pillW: 66, pillH: 18 },
                    ] as const
                  ).map((opt) => {
                    const on = settings.island_scale === opt.value
                    return (
                      <TactileButton
                        key={opt.value}
                        variant="tile"
                        type="button"
                        role="radio"
                        aria-checked={on}
                        disabled={disabled || savingKey("island_scale")}
                        onClick={() => onDisplayPatch({ island_scale: opt.value })}
                        className={cn(
                          "jn-interactive flex h-[78px] cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border",
                          on
                            ? "border-[1.5px] border-jn-primary bg-jn-primary-wash"
                            : "border-jn-line bg-jn-well hover:bg-jn-track/60",
                        )}
                      >
                        <span
                          aria-hidden
                          style={on ? { backgroundColor: "var(--pn-capsule-fill)", width: opt.pillW, height: opt.pillH } : { width: opt.pillW, height: opt.pillH }}
                          className={cn(
                            "flex items-center rounded-full px-1",
                            !on && "bg-jn-text-3/60",
                          )}
                        >
                          <i
                            style={{ width: Math.round(opt.pillH * 0.55), height: Math.round(opt.pillH * 0.55) }}
                            className={cn("rounded-full", on ? "bg-jn-primary" : "bg-jn-surface")}
                          />
                        </span>
                        <span className="flex items-center gap-1 text-xs">
                          <span className={cn("font-bold", on ? "text-jn-primary-ink" : "text-jn-text")}>{opt.label}</span>
                          <span className={cn("tnum font-mono text-[11px]", on ? "text-jn-primary-ink" : "text-jn-text-3")}>
                            {opt.value}%
                          </span>
                        </span>
                      </TactileButton>
                    )
                  })}
                </div>
              </div>

              <SculptedOpacitySlider
                value={settings.island_opacity}
                disabled={disabled || savingKey("island_opacity")}
                caption="不透明度（仅作用于胶囊，右键菜单保持清晰）"
                onCommit={(v) => onDisplayPatch({ island_opacity: v })}
              />
            </SectionCard>

            {/* 右卡：窗口与贴边行为（2×2 触控磁贴） */}
            <SectionCard
              icon="layoutGrid"
              title="窗口与贴边行为"
              subtitle="点击磁贴即刻开关，替代冗长设置列表"
            >
              <div className="grid flex-1 grid-cols-1 gap-3 @[460px]:grid-cols-2">
                <TactileToggleTile
                  icon="pin"
                  title="灵动岛置顶"
                  desc="本体与分身始终浮于其他窗口之上"
                  checked={settings.always_on_top}
                  disabled={disabled || savingKey("always_on_top")}
                  onChange={onTopmost}
                />
                <TactileToggleTile
                  icon="dock"
                  title="贴边停靠"
                  desc="拖至屏幕边缘自动吸附，关闭即解除"
                  checked={settings.dock_enabled}
                  disabled={disabled || savingKey("dock_enabled")}
                  onChange={onDock}
                />
                <TactileToggleTile
                  icon="panelTop"
                  title="上下贴边保持完整"
                  desc="贴顶或贴底常显完整胶囊，不收成小点"
                  tag="胶囊专属"
                  checked={settings.island_horizontal_dock_full !== false}
                  disabled={disabled || savingKey("island_horizontal_dock_full") || !settings.dock_enabled}
                  onChange={onHorizontalDockFull}
                />
                <TactileToggleTile
                  icon="dark"
                  title="免打扰模式"
                  desc="暂停增量与水位提醒，后台继续采集"
                  checked={settings.dnd}
                  disabled={disabled || savingKey("dnd")}
                  onChange={onDnd}
                />
              </div>
            </SectionCard>
          </div>
        </div>
      ) : tab === "flow" ? (
        <div className="grid grid-cols-1 gap-3.5 @[820px]:grid-cols-2">
          {/* 左卡：实时路由与额度预警 */}
          <SectionCard
            icon="gitBranch"
            title="实时路由与额度预警"
            subtitle="胶囊流向动画与超额提醒规则"
            right={
              <Select
                variant="field"
                width="full"
                className="h-8 w-[114px] text-xs"
                label="预警阈值"
                disabled={disabled || linkageSaving}
                value={String(linkage.quota_warn_percent ?? 80)}
                options={WARN_OPTIONS}
                onChange={(v) => onLinkagePatch({ quota_warn_percent: Number(v) })}
              />
            }
          >
            <div className="flex flex-col gap-2.5">
              <CompactSwitchRow
                icon="navGateway"
                title="显示请求流向"
                desc="胶囊画出「工具 → 分组 → 来源」；关闭仅看 Token"
                checked={Boolean(linkage.show_route_flow)}
                disabled={disabled || linkageSaving}
                onChange={(on) => onLinkagePatch({ show_route_flow: on })}
              />
              <CompactSwitchRow
                icon="warning"
                title="改道与失败提示"
                desc="上游拒绝、自动改道或失败时变形提示 1.5 秒"
                checked={Boolean(linkage.route_feedback)}
                disabled={disabled || linkageSaving}
                onChange={(on) => onLinkagePatch({ route_feedback: on, signals: on })}
              />
              <CompactSwitchRow
                icon="layers"
                title="多工具同时在写"
                desc="多 Agent 并发写入时叠放最多 3 个工具图标"
                checked={Boolean(linkage.multi_tool_stack)}
                disabled={disabled || linkageSaving}
                onChange={(on) => onLinkagePatch({ multi_tool_stack: on })}
              />
            </div>

            <div className="grid flex-1 grid-cols-1 gap-2.5 @[420px]:grid-cols-2">
              <TactileToggleTile
                compact
                icon="shuffle"
                title="预警推荐接替来源"
                desc="优先推荐同分组余量来源；「改用」仅调整顺序"
                checked={Boolean(linkage.quota_suggest_fallback)}
                disabled={disabled || linkageSaving}
                onChange={(on) => onLinkagePatch({ quota_suggest_fallback: on })}
              />
              <TactileToggleTile
                compact
                icon="clock"
                title="自动化等额度气泡"
                desc="定时任务等待额度恢复时，在胶囊旁弹分离气泡"
                checked={Boolean(linkage.automation_bubble)}
                disabled={disabled || linkageSaving}
                onChange={(on) => onLinkagePatch({ automation_bubble: on })}
              />
            </div>

            <div className="flex items-center gap-2 rounded-2xl bg-jn-well px-3.5 py-2.5 text-[11.5px] text-jn-text-2">
              <Icon name="info" size="sm" className="shrink-0 text-jn-info" />
              <span>免打扰或系统「减少动效」开启时，以上变形与预警将自动降级为纯色提示。</span>
            </div>
          </SectionCard>

          {/* 右卡：Bot 互动与小剧场 */}
          <SectionCard
            icon="spark"
            title="Bot 互动与小剧场"
            badge="胶囊专属"
            subtitle="点击磁贴开关对应趣味彩蛋与互动"
            right={
              <Button
                kind="ghost"
                size="sm"
                disabled={disabled || linkageSaving}
                onClick={() => onLinkagePatch(capsuleBotToggleAllPatch(!anyBotOn))}
              >
                {anyBotOn ? "全部静默" : "全部开启"}
              </Button>
            }
          >
            <div className="grid flex-1 grid-cols-1 gap-2.5 @[420px]:grid-cols-2">
              <TactileToggleTile
                icon="coffee"
                title="Bot 道具与小剧场"
                desc="签到、重置、长任务完成或深夜加班时登场一次"
                checked={Boolean(linkage.props_theater)}
                disabled={disabled || linkageSaving}
                onChange={(on) => onLinkagePatch({ props_theater: on })}
              />
              <TactileToggleTile
                icon="celebrate"
                title="里程碑彩带"
                desc="今日 Token 首次越过 1M、10M 时各撒一次轻彩带"
                checked={Boolean(linkage.milestone_confetti)}
                disabled={disabled || linkageSaving}
                onChange={(on) => onLinkagePatch({ milestone_confetti: on })}
              />
              <TactileToggleTile
                icon="smile"
                title="戳一戳反应"
                desc="单击眨眼回应、连戳 3 次挤眼；告警期间不响应"
                checked={Boolean(linkage.poke_reaction)}
                disabled={disabled || linkageSaving}
                onChange={(on) => onLinkagePatch({ poke_reaction: on })}
              />
              <TactileToggleTile
                icon="trophy"
                title="今日回顾与成就"
                desc="傍晚 18:00 后空闲 30 分钟弹出回顾卡与成就"
                checked={Boolean(linkage.daily_recap)}
                disabled={disabled || linkageSaving}
                onChange={(on) => onLinkagePatch({ daily_recap: on })}
              />
            </div>

            <BotExpressionStrip />
          </SectionCard>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 @[900px]:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] @[900px]:items-start">
          {/* 左卡：智能跟随与刷新 */}
          <SectionCard
            icon="navProviders"
            title="智能跟随与联动"
            subtitle="本体自动识别活跃工具与账号，低频判定默认收起"
          >
            <SmartFollowBody
              linkage={linkage}
              disabled={disabled || linkageSaving}
              ignoredCount={ignoredCount}
              onClearIgnored={onClearIgnored}
              onPatch={onLinkagePatch}
              footer={
                <div className="flex flex-wrap items-center gap-2 border-t border-jn-line pt-3">
                  <Icon name="refresh" size="sm" className="text-jn-text-2" />
                  <span className="text-xs font-semibold text-jn-text-2">自动刷新间隔</span>
                  <Select
                    variant="field"
                    width="full"
                    className="h-8 w-[94px]"
                    label="自动刷新间隔"
                    disabled={disabled || savingKey("refresh_minutes")}
                    value={String(settings.refresh_minutes)}
                    options={REFRESH_OPTIONS}
                    onChange={(v) => onDisplayPatch({ refresh_minutes: Number(v) })}
                  />
                  <span className="flex-1" />
                  <IslandActionButton action="refresh" icon="refresh" label="立即刷新" done="已开始刷新" />
                </div>
              }
            />
          </SectionCard>

          {/* 右卡：连接与分身完整表 */}
          <IslandClonesTable settings={settings} ready={ready} />
        </div>
      )}
    </div>
  )
}

/** 二级页：经典卡片极简设置页（I-04） */
function ClassicStudioView({
  settings,
  linkage,
  activeStyle,
  ready,
  disabled,
  savingKey,
  previewState,
  clonesOpen,
  ignoredCount,
  onBack,
  onPreviewStateChange,
  onToggleClones,
  onGoCapsule,
  onActivateClassic,
  onDisplayPatch,
  onTopmost,
  onDock,
  onDnd,
  onLinkagePatch,
  onClearIgnored,
}: {
  settings: AppSettings
  linkage: IslandLinkageDto
  activeStyle: IslandStyle
  ready: boolean
  disabled: boolean
  savingKey: (key: string) => boolean
  previewState: ClassicStudioState
  clonesOpen: boolean
  ignoredCount: number
  onBack: () => void
  onPreviewStateChange: (next: ClassicStudioState) => void
  onToggleClones: () => void
  onGoCapsule: () => void
  onActivateClassic: () => void
  onDisplayPatch: (patch: Partial<Pick<AppSettings, "island_opacity" | "island_scale" | "island_shrink_scale" | "refresh_minutes">>) => void
  onTopmost: (on: boolean) => void
  onDock: (on: boolean) => void
  onDnd: (on: boolean) => void
  onLinkagePatch: (patch: Partial<IslandLinkageDto>) => void
  onClearIgnored: () => void
}) {
  const linkageSaving = savingKey("island_linkage")
  const islandCount = 1 + settings.island_clones.length

  return (
    <div className="flex flex-col gap-3.5">
      {/* 融合二级顶栏 */}
      <header className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          aria-label="返回灵动岛"
          onClick={onBack}
          className="jn-interactive inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-jn-line bg-jn-surface pl-2.5 pr-3.5 text-[12.5px] font-semibold text-jn-text-2 shadow-jn-surface hover:text-jn-text"
        >
          <Icon name="arrowLeft" size="sm" />
          灵动岛
        </button>

        <div className="flex items-center gap-2.5">
          <span className="grid size-8 shrink-0 place-items-center rounded-[11px] border border-jn-line bg-jn-well text-jn-text-2">
            <Icon name="panelTop" size="sm" />
          </span>
          <h1 className="text-[17px] font-bold text-jn-text">经典卡片</h1>
          <StatusPill tone={activeStyle === "classic" ? "success" : "neutral"}>
            {activeStyle === "classic" ? "使用中" : "备选样式"}
          </StatusPill>
        </div>

        <span className="flex-1" />

        {activeStyle !== "classic" ? (
          <Button
            kind="primary"
            size="sm"
            icon="check"
            disabled={disabled || savingKey("island_style")}
            onClick={onActivateClassic}
          >
            切换为经典样式
          </Button>
        ) : (
          <button
            type="button"
            onClick={onGoCapsule}
            className="jn-interactive inline-flex h-[34px] cursor-pointer items-center gap-1.5 rounded-full bg-jn-well px-3 text-xs font-medium text-jn-text-2 hover:bg-jn-track/70 hover:text-jn-text"
          >
            <Icon name="bot" size="xs" />
            胶囊灵动岛
          </button>
        )}
      </header>

      {/* 顶部宽幅经典舞台 */}
      <ClassicStudioStage
        settings={settings}
        previewState={previewState}
        onPreviewStateChange={onPreviewStateChange}
      />

      {/* 下方双栏 Bento */}
      <div className="grid grid-cols-1 gap-3.5 @[820px]:grid-cols-2">
        {/* 左卡：双档缩放、透明度与窗口三磁贴 */}
        <SectionCard
          neutralIcon
          icon="sliders"
          title="双档缩放与窗口行为"
          subtitle="分别调整展开卡片与贴边停靠条尺寸"
          className="gap-5"
        >
          <div className="grid grid-cols-1 gap-2.5 @[420px]:grid-cols-2">
            <div className="flex flex-col gap-2 rounded-2xl bg-jn-well p-3">
              <span className="text-xs font-semibold text-jn-text">展开卡片大小</span>
              <div role="radiogroup" aria-label="展开卡片大小" className="grid grid-cols-3 gap-1 rounded-xl bg-jn-surface p-1">
                {[85, 100, 115].map((val) => {
                  const on = settings.island_scale === val
                  return (
                    <button
                      key={val}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      disabled={disabled || savingKey("island_scale")}
                      onClick={() => onDisplayPatch({ island_scale: val })}
                      className={cn(
                        "jn-interactive tnum h-7 cursor-pointer rounded-lg font-mono text-[11.5px] font-semibold",
                        on ? "bg-jn-primary text-jn-on-primary" : "text-jn-text-2 hover:text-jn-text",
                      )}
                    >
                      {val}%
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="flex flex-col gap-2 rounded-2xl bg-jn-well p-3">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-jn-text">停靠条缩小尺寸</span>
                <span className="rounded-full bg-jn-surface px-1.5 py-0.5 text-[9.5px] font-semibold text-jn-text-3">
                  经典专属
                </span>
              </div>
              <div role="radiogroup" aria-label="停靠条缩小尺寸" className="grid grid-cols-3 gap-1 rounded-xl bg-jn-surface p-1">
                {[75, 100, 125].map((val) => {
                  const on = settings.island_shrink_scale === val
                  return (
                    <button
                      key={val}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      disabled={disabled || savingKey("island_shrink_scale")}
                      onClick={() => onDisplayPatch({ island_shrink_scale: val })}
                      className={cn(
                        "jn-interactive tnum h-7 cursor-pointer rounded-lg font-mono text-[11.5px] font-semibold",
                        on ? "bg-jn-primary text-jn-on-primary" : "text-jn-text-2 hover:text-jn-text",
                      )}
                    >
                      {val}%
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          <SculptedOpacitySlider
            value={settings.island_opacity}
            disabled={disabled || savingKey("island_opacity")}
            caption="不透明度（菜单保持清晰）"
            onCommit={(v) => onDisplayPatch({ island_opacity: v })}
          />

          <div className="grid grid-cols-1 gap-2.5 @[420px]:grid-cols-3">
            <TactileToggleTile
              compact
              icon="pin"
              title="灵动岛置顶"
              desc="始终浮于窗口最前"
              checked={settings.always_on_top}
              disabled={disabled || savingKey("always_on_top")}
              onChange={onTopmost}
            />
            <TactileToggleTile
              compact
              icon="dock"
              title="贴边停靠"
              desc="拖至边缘自动吸附"
              checked={settings.dock_enabled}
              disabled={disabled || savingKey("dock_enabled")}
              onChange={onDock}
            />
            <TactileToggleTile
              compact
              icon="dark"
              title="免打扰模式"
              desc="暂停跳动继续采集"
              checked={settings.dnd}
              disabled={disabled || savingKey("dnd")}
              onChange={onDnd}
            />
          </div>

          <div className="mt-auto flex items-center gap-2 border-t border-jn-line pt-3 text-xs text-jn-text-3">
            <Icon name="info" size="sm" className="shrink-0" />
            <span>改动即时生效，切换回胶囊样式时保留各自缩放比例</span>
          </div>
        </SectionCard>

        {/* 右卡：智能跟随与多岛刷新 */}
        <SectionCard
          icon="navProviders"
          title="智能跟随与多岛刷新"
          subtitle="与胶囊共用同一套账号监听和分身数据"
        >
          <SmartFollowBody
            linkage={linkage}
            disabled={disabled || linkageSaving}
            ignoredCount={ignoredCount}
            onClearIgnored={onClearIgnored}
            onPatch={onLinkagePatch}
            footer={
              <div className="flex flex-wrap items-center gap-2 border-t border-jn-line pt-3">
                <Icon name="refresh" size="sm" className="text-jn-text-2" />
                <span className="text-xs font-semibold text-jn-text-2">刷新间隔</span>
                <Select
                  variant="field"
                  width="full"
                  className="h-8 w-[90px]"
                  label="自动刷新间隔"
                  disabled={disabled || savingKey("refresh_minutes")}
                  value={String(settings.refresh_minutes)}
                  options={REFRESH_OPTIONS}
                  onChange={(v) => onDisplayPatch({ refresh_minutes: Number(v) })}
                />
                <span className="flex-1" />
                <IslandActionButton action="refresh" icon="refresh" label="立即刷新" done="已开始刷新" />
                <Button kind="soft" size="sm" icon="copy" onClick={onToggleClones}>
                  {clonesOpen ? "收起分身" : `分身 ${islandCount}/${MAX_ISLANDS}`}
                </Button>
              </div>
            }
          />
        </SectionCard>
      </div>

      {/* 按需展开的完整分身管理表 */}
      <Collapse open={clonesOpen}>
        <IslandClonesTable settings={settings} ready={ready} />
      </Collapse>
    </div>
  )
}
