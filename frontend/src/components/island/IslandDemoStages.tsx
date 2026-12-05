import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react"
import "./capsule.css"
import { cn } from "@/lib/utils"
import type { AppSettings, IslandLinkageDto } from "@/lib/api"
import type { BotExpr } from "@/lib/botExpression"
import { capsulePresetLabel, detectCapsulePreset } from "@/lib/islandPresets"
import { PlatformLogo } from "@/components/brand/PlatformLogo"
import { Icon } from "@/icons"
import {
  AnimatedNumber,
  Collapse,
  DURATION,
  EASE,
  m,
  Presence,
  SlideIndicator,
  SPRING,
  useEffectiveReducedMotion,
  useGlidePill,
} from "@/motion"
import { Bot, type BotRing } from "./Bot"

const CAPSULE_DEMO_SCENES = [
  { id: "route", num: "1", label: "路由流向" },
  { id: "dock", num: "2", label: "贴边吸附" },
  { id: "warn", num: "3", label: "预警气泡" },
  { id: "theater", num: "4", label: "小剧场" },
] as const

const CLASSIC_DEMO_SCENES = [
  { id: "bars", num: "1", label: "进度条直读" },
  { id: "expand", num: "2", label: "双击展开" },
  { id: "dock", num: "3", label: "贴边探出" },
] as const

export type CapsuleStudioState = "route" | "warn" | "dock" | "theater"
export type ClassicStudioState = "collapsed" | "expanded" | "docked"

const SCENE_MS = 3400

const CAPSULE_SHELL_STYLE: CSSProperties = {
  backgroundColor: "var(--pn-capsule-fill)",
  color: "var(--pn-capsule-text)",
  borderColor: "var(--pn-capsule-rim-top)",
  boxShadow:
    "inset 0 1px 0 var(--pn-capsule-rim-top), 0 4px 12px color-mix(in srgb, var(--pn-capsule-bg) 36%, transparent), 0 14px 32px color-mix(in srgb, var(--pn-capsule-bg) 24%, transparent)",
}

const BUBBLE_SHELL_STYLE: CSSProperties = {
  backgroundColor: "var(--pn-capsule-fill)",
  color: "var(--pn-capsule-text)",
  borderColor: "var(--pn-capsule-rim-top)",
  boxShadow:
    "inset 0 1px 0 var(--pn-capsule-rim-top), 0 4px 12px color-mix(in srgb, var(--pn-capsule-bg) 28%, transparent)",
}

const CONTENT_SWAP_TRANSITION = { duration: DURATION.dialog, ease: EASE.standard } as const

function ambientGlowColor(mode: CapsuleStudioState): string {
  if (mode === "warn") return "var(--pn-capsule-orange)"
  if (mode === "dock") return "var(--pn-capsule-cyan)"
  if (mode === "theater") return "var(--pn-capsule-green)"
  return "var(--pn-capsule-green)"
}

function demoRings(warn: boolean, p5 = 38, p7 = 62): BotRing[] {
  return [
    {
      p: warn ? 82 : p5,
      geometry: "arc",
      color: warn ? "var(--pn-capsule-orange)" : "var(--pn-capsule-green)",
      warn,
      aria: "5 小时额度",
    },
    {
      p: p7,
      geometry: "arc",
      color: "var(--pn-capsule-blue)",
      aria: "7 天额度",
    },
  ]
}

function useDemoCycle(count: number, paused: boolean, reduced: boolean) {
  const [index, setIndex] = useState(0)
  const [pageHidden, setPageHidden] = useState(() => (typeof document !== "undefined" ? document.hidden : false))

  useEffect(() => {
    const sync = () => setPageHidden(document.hidden)
    document.addEventListener("visibilitychange", sync)
    return () => document.removeEventListener("visibilitychange", sync)
  }, [])

  const running = !paused && !pageHidden && !reduced

  useEffect(() => {
    if (!running) return
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % count)
    }, SCENE_MS)
    return () => window.clearInterval(timer)
  }, [count, running])

  return { index, setIndex, running }
}

/** 模拟写入态的温和 Token 递进，让静止的舞台有克制的呼吸感 */
function useLiveTokenDemo(active: boolean) {
  const [tokens, setTokens] = useState(124)
  useEffect(() => {
    if (!active) return
    const timer = window.setInterval(() => {
      setTokens((prev) => (prev >= 148 ? 124 : prev + 3))
    }, 2200)
    return () => window.clearInterval(timer)
  }, [active])
  return tokens
}

function CelebrationSparks({ show, reduced }: { show: boolean; reduced: boolean }) {
  return (
    <Presence initial={false}>
      {show && !reduced && (
        <m.span
          key="sparks"
          aria-hidden
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: DURATION.pop, ease: EASE.standard }}
          className="pointer-events-none absolute -top-3 left-11 flex gap-2.5"
        >
          {[
            { cls: "bg-jn-primary", dy: -6, delay: 0, dur: 1.45 },
            { cls: "bg-jn-warning", dy: -9, delay: 0.18, dur: 1.6 },
            { cls: "bg-jn-info", dy: -5, delay: 0.34, dur: 1.5 },
          ].map((dot, idx) => (
            <m.i
              key={idx}
              initial={{ y: 5, opacity: 0, scale: 0.45 }}
              animate={{ y: [3, dot.dy, 3], opacity: [0.35, 1, 0.35], scale: [0.75, 1.15, 0.75] }}
              transition={{ duration: dot.dur, delay: dot.delay, repeat: Infinity, ease: "easeInOut" }}
              className={cn("size-1.5 rounded-full", dot.cls)}
            />
          ))}
        </m.span>
      )}
    </Presence>
  )
}

/** 一级页右大卡：胶囊活体动效演示舞台（单壳体液态形变 + 4 幕循环 + 光标眼神跟随 + 点 Bot 试戳） */
export function CapsuleHubDemoStage() {
  const reduced = useEffectiveReducedMotion()
  const [hovered, setHovered] = useState(false)
  const [dockPeek, setDockPeek] = useState(false)
  const [pokeToast, setPokeToast] = useState<string | null>(null)
  const [pokedExpr, setPokedExpr] = useState<BotExpr | null>(null)
  const [poking, setPoking] = useState(false)
  const pokeCount = useRef(0)
  const pokeTimer = useRef(0)
  const hopTimer = useRef(0)
  const { index, setIndex, running } = useDemoCycle(CAPSULE_DEMO_SCENES.length, hovered, reduced)
  const scene = CAPSULE_DEMO_SCENES[index].id
  const liveTokens = useLiveTokenDemo(!reduced && (scene === "route" || (scene === "dock" && dockPeek)))

  useEffect(() => () => {
    window.clearTimeout(pokeTimer.current)
    window.clearTimeout(hopTimer.current)
  }, [])

  const triggerPoke = (event: React.MouseEvent) => {
    event.stopPropagation()
    pokeCount.current += 1
    const triple = pokeCount.current >= 3
    if (triple) pokeCount.current = 0
    setPokedExpr(triple ? "drag" : "happy")
    setPokeToast(triple ? "连戳挤眼 > <" : "眨眼回应！")
    setPoking(true)
    window.clearTimeout(hopTimer.current)
    hopTimer.current = window.setTimeout(() => setPoking(false), 160)
    window.clearTimeout(pokeTimer.current)
    pokeTimer.current = window.setTimeout(() => {
      setPokedExpr(null)
      setPokeToast(null)
    }, triple ? 1800 : 950)
  }

  const isCompactEar = scene === "dock" && !dockPeek
  const showDetachedBubble = !isCompactEar
  const expr: BotExpr =
    pokedExpr ??
    (scene === "warn" ? "worry" : scene === "theater" ? "happy" : isCompactEar ? "peek" : "work")

  const contentKey = isCompactEar ? "ear" : scene === "dock" ? "route" : scene

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => {
        setHovered(false)
        setDockPeek(false)
      }}
      className="relative flex h-[296px] w-full flex-col justify-between overflow-hidden rounded-[20px] border border-jn-mint-2 bg-gradient-to-br from-jn-primary-wash via-jn-surface/80 to-jn-primary-soft/60 p-3.5"
    >
      {/* 顶栏提示与试戳入口 */}
      <div className="relative z-10 flex items-center gap-2">
        <span className="inline-flex h-6 items-center gap-1.5 rounded-full border border-jn-mint-2 bg-jn-surface px-2.5 text-[10.5px] font-semibold text-jn-primary-ink">
          <span className="size-1.5 rounded-full bg-jn-primary" />
          实时动效演示 · 移动鼠标 Bot 会看你
        </span>
        <span className="flex-1" />
        <button
          type="button"
          onClick={triggerPoke}
          className="jn-interactive inline-flex h-6 cursor-pointer items-center gap-1 rounded-full bg-jn-primary-soft px-2.5 text-[10.5px] font-semibold text-jn-primary-ink hover:bg-jn-mint-2"
        >
          <Icon name="hand" size="xs" />
          <Presence mode="wait" initial={false}>
            <m.span
              key={pokeToast ?? "idle"}
              initial={reduced ? false : { opacity: 0, y: 3 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? undefined : { opacity: 0, y: -3 }}
              transition={{ duration: DURATION.feedback, ease: EASE.standard }}
            >
              {pokeToast ?? "戳 Bot"}
            </m.span>
          </Presence>
        </button>
      </div>

      {/* 居中活体舞台：单胶囊壳体液态形变 */}
      <div className="relative flex flex-1 flex-col items-center justify-center gap-3.5">
        {/* 柔和氛围背光 */}
        <m.div
          aria-hidden
          animate={{
            opacity: reduced ? 0.14 : scene === "warn" ? 0.24 : 0.18,
            x: isCompactEar ? 140 : 0,
            scale: isCompactEar ? 0.7 : 1,
          }}
          transition={SPRING.liquidSettle}
          style={{
            background: `radial-gradient(circle, ${ambientGlowColor(scene)} 0%, transparent 70%)`,
          }}
          className="pointer-events-none absolute h-28 w-72 rounded-full blur-2xl"
        />

        {/* 右侧贴边导轨提示 */}
        <Presence initial={false}>
          {isCompactEar && (
            <m.div
              key="hub-right-edge"
              aria-hidden
              initial={reduced ? false : { opacity: 0, x: 8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduced ? undefined : { opacity: 0, x: 8 }}
              transition={{ duration: DURATION.pop, ease: EASE.standard }}
              className="pointer-events-none absolute -right-3.5 top-1/2 h-24 w-1 -translate-y-1/2 rounded-l-full bg-jn-primary/45"
            />
          )}
        </Presence>

        <div className="relative flex min-h-[58px] w-full items-center justify-center">
          <m.div
            layout={!reduced}
            transition={{ layout: SPRING.island }}
            className={cn(
              "relative flex w-full items-center gap-2.5",
              isCompactEar ? "justify-end" : "justify-center",
            )}
          >
            <Presence mode="popLayout" initial={false}>
              {isCompactEar && (
                <m.span
                  key="ear-hint"
                  layout="position"
                  initial={reduced ? false : { opacity: 0, x: -8, filter: "blur(4px)" }}
                  animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
                  exit={reduced ? undefined : { opacity: 0, x: -6, filter: "blur(4px)" }}
                  transition={CONTENT_SWAP_TRANSITION}
                  className="text-[11px] font-semibold text-jn-primary-ink"
                >
                  悬停小耳弹性探出 →
                </m.span>
              )}
            </Presence>

            {/* 持久化胶囊主体：绝不销毁重建，只做弹簧形变 */}
            <m.div
              layout={!reduced}
              onClick={triggerPoke}
              onMouseEnter={() => {
                if (scene === "dock") setDockPeek(true)
              }}
              whileHover={reduced ? undefined : { scale: 1.02 }}
              whileTap={reduced ? undefined : { scale: 0.96 }}
              animate={{
                x: isCompactEar ? 14 : 0,
                y: poking && !reduced ? -3 : 0,
                borderTopLeftRadius: 24,
                borderBottomLeftRadius: 24,
                borderTopRightRadius: isCompactEar ? 4 : 24,
                borderBottomRightRadius: isCompactEar ? 4 : 24,
              }}
              transition={{
                layout: SPRING.island,
                x: SPRING.island,
                y: SPRING.tactile,
                borderTopRightRadius: SPRING.island,
                borderBottomRightRadius: SPRING.island,
                scale: SPRING.tactile,
              }}
              style={CAPSULE_SHELL_STYLE}
              className={cn(
                "relative flex h-12 cursor-pointer items-center border transition-colors duration-300",
                isCompactEar ? "w-[48px] justify-center border-r-0 pl-1.5 pr-1" : "gap-2.5 pl-1.5 pr-4",
                scene === "warn" ? "border-jn-warning/65" : "border-jn-primary/45",
              )}
            >
              <CelebrationSparks show={scene === "theater"} reduced={reduced} />

              <m.div layout="position" transition={SPRING.island} className="shrink-0">
                <Bot
                  size={36}
                  ringWidth={2.5}
                  ringGap={1.5}
                  rings={demoRings(scene === "warn")}
                  expr={expr}
                  reduced={reduced}
                  pokeable
                />
              </m.div>

              <Presence mode="popLayout" initial={false}>
                {!isCompactEar && (
                  <m.div
                    key={contentKey}
                    layout="position"
                    initial={reduced ? false : { opacity: 0, filter: "blur(5px)", scale: 0.94, x: 6 }}
                    animate={{ opacity: 1, filter: "blur(0px)", scale: 1, x: 0 }}
                    exit={reduced ? undefined : { opacity: 0, filter: "blur(5px)", scale: 0.94, x: -6 }}
                    transition={CONTENT_SWAP_TRANSITION}
                    className="flex items-center gap-2 whitespace-nowrap"
                  >
                    {contentKey === "route" ? (
                      <>
                        <PlatformLogo platform="claude" size={16} />
                        <m.span
                          animate={reduced ? undefined : { x: [0, 2, 0] }}
                          transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
                          className="inline-flex text-jn-primary"
                        >
                          <Icon name="arrowRight" size="xs" />
                        </m.span>
                        <span className="inline-flex h-6 items-center gap-1.5 rounded-full bg-white/10 px-2.5 text-xs font-semibold">
                          <i className="size-1.5 rounded-full bg-jn-primary" />
                          Momo
                        </span>
                        <AnimatedNumber
                          value={liveTokens}
                          format={(v) => `+${(v / 10).toFixed(1)}K`}
                          className="tnum font-mono text-[13px] font-bold"
                        />
                      </>
                    ) : contentKey === "warn" ? (
                      <>
                        <span className="tnum font-mono text-xs font-bold text-jn-warning">5h 额度 82%</span>
                        <span className="rounded-full bg-jn-warning/20 px-2 py-0.5 text-[10.5px] font-semibold text-jn-warning">
                          高水位
                        </span>
                      </>
                    ) : (
                      <>
                        <Icon name="celebrate" size="sm" className="text-jn-warning" />
                        <span className="text-xs font-bold">今日突破 1.0M</span>
                      </>
                    )}
                  </m.div>
                )}
              </Presence>
            </m.div>

            {/* 持久化右侧分离气泡：切幕时平滑形变内容，仅贴边收起时弹性吸入胶囊 */}
            <Presence mode="popLayout" initial={false}>
              {showDetachedBubble && (
                <m.div
                  key="hub-bubble"
                  layout={!reduced}
                  initial={reduced ? false : { opacity: 0, scale: 0.8, x: -18, filter: "blur(5px)" }}
                  animate={{ opacity: 1, scale: 1, x: 0, filter: "blur(0px)" }}
                  exit={reduced ? undefined : { opacity: 0, scale: 0.8, x: -18, filter: "blur(5px)" }}
                  transition={{
                    layout: SPRING.island,
                    opacity: CONTENT_SWAP_TRANSITION,
                    scale: SPRING.island,
                    x: SPRING.island,
                    filter: CONTENT_SWAP_TRANSITION,
                  }}
                  style={{ ...BUBBLE_SHELL_STYLE, borderRadius: 19 }}
                  className={cn(
                    "flex h-[38px] items-center overflow-hidden border px-3 text-[11.5px] font-semibold transition-colors duration-300",
                    scene === "warn" ? "border-jn-warning/50" : "border-white/15",
                  )}
                >
                  <Presence mode="popLayout" initial={false}>
                    <m.span
                      key={contentKey}
                      initial={reduced ? false : { opacity: 0, filter: "blur(4px)", y: 4 }}
                      animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
                      exit={reduced ? undefined : { opacity: 0, filter: "blur(4px)", y: -4 }}
                      transition={CONTENT_SWAP_TRANSITION}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Icon
                        name={contentKey === "warn" ? "shuffle" : contentKey === "theater" ? "coffee" : "spark"}
                        size="xs"
                        className={contentKey === "theater" ? "text-jn-primary" : "text-jn-warning"}
                      />
                      <span>
                        {contentKey === "warn"
                          ? "建议改用 Codex · 余 76%"
                          : contentKey === "theater"
                            ? "深夜写码辛苦啦"
                            : "1M 里程碑"}
                      </span>
                    </m.span>
                  </Presence>
                </m.div>
              )}
            </Presence>
          </m.div>
        </div>

        {/* 动效能力微标行 */}
        <div className="relative z-10 flex flex-wrap items-center justify-center gap-2">
          {[
            { dot: "bg-jn-primary", text: "眼神实时追随光标" },
            { dot: "bg-jn-info", text: "贴边弹性缩成小耳" },
            { dot: "bg-jn-warning", text: "预警自动弹接替泡" },
          ].map((item) => (
            <span
              key={item.text}
              className="inline-flex h-6 items-center gap-1.5 rounded-full border border-jn-mint-2 bg-jn-surface px-2.5 text-[10.5px] font-medium text-jn-primary-ink"
            >
              <i className={cn("size-1.5 rounded-full", item.dot)} />
              {item.text}
            </span>
          ))}
        </div>
      </div>

      {/* 4 幕互动时间轴 */}
      <DemoTimeline
        id="capsule-hub-timeline"
        tone="primary"
        items={CAPSULE_DEMO_SCENES}
        activeIndex={index}
        running={running}
        onSelect={(next) => {
          setDockPeek(false)
          setIndex(next)
        }}
      />
    </div>
  )
}

/** 一级页左大卡：经典卡片 3 幕克制动效演示舞台 */
export function ClassicHubDemoStage() {
  const reduced = useEffectiveReducedMotion()
  const [hovered, setHovered] = useState(false)
  const [dockPeek, setDockPeek] = useState(false)
  const { index, setIndex, running } = useDemoCycle(CLASSIC_DEMO_SCENES.length, hovered, reduced)
  const scene = CLASSIC_DEMO_SCENES[index].id
  const showDockedBar = scene === "dock" && !dockPeek

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => {
        setHovered(false)
        setDockPeek(false)
      }}
      className="relative flex h-[296px] w-full flex-col justify-between overflow-hidden rounded-[20px] border border-jn-line bg-gradient-to-br from-jn-well via-jn-surface/75 to-jn-well p-3.5"
    >
      {/* 顶栏提示与停靠条参考 */}
      <div className="flex items-center gap-2">
        <span className="inline-flex h-6 items-center gap-1.5 rounded-full border border-jn-line bg-jn-surface px-2.5 text-[10.5px] font-semibold text-jn-text-2">
          <Icon name={running ? "play" : "pause"} size="xs" />
          动效演示 · 悬停可交互
        </span>
        <span className="flex-1" />
        <span className="inline-flex h-6 items-center gap-1.5 rounded-full border border-jn-line bg-jn-surface px-2 text-[10px] text-jn-text-3">
          <span
            style={{ backgroundColor: "var(--pn-capsule-fill)" }}
            className="flex h-1.5 w-8 items-center gap-0.5 rounded-full px-0.5"
          >
            <i className="h-1 w-3 rounded-full bg-jn-primary" />
            <i className="h-1 flex-1 rounded-full bg-jn-info" />
          </span>
          贴边收起态
        </span>
      </div>

      {/* 主演示区：平滑变形与折展 */}
      <div className="flex flex-1 flex-col items-center justify-center gap-2.5">
        <Presence mode="popLayout" initial={false}>
          {showDockedBar ? (
            <m.div
              key="classic-dock"
              initial={reduced ? false : { y: 10, opacity: 0, scale: 0.92, filter: "blur(4px)" }}
              animate={{ y: 0, opacity: 1, scale: 1, filter: "blur(0px)" }}
              exit={reduced ? undefined : { y: -8, opacity: 0, scale: 0.92, filter: "blur(4px)" }}
              transition={SPRING.liquidSettle}
              onMouseEnter={() => setDockPeek(true)}
              className="flex cursor-pointer flex-col items-center gap-3"
            >
              <div
                style={CAPSULE_SHELL_STYLE}
                className="flex h-3.5 w-[108px] items-center gap-1 rounded-full border px-1"
              >
                <span className="h-1.5 w-[38%] rounded-full bg-jn-primary" />
                <span className="h-1.5 flex-1 rounded-full bg-jn-info" />
              </div>
              <span className="inline-flex h-6 items-center gap-1 rounded-full border border-jn-line bg-jn-surface px-3 text-[11px] font-medium text-jn-text-2">
                <Icon name="expand" size="xs" className="text-jn-text-3" />
                悬停停靠条 150ms 优雅探出卡片
              </span>
            </m.div>
          ) : (
            <m.div
              key="classic-card"
              layout={!reduced}
              initial={reduced ? false : { opacity: 0, y: 8, scale: 0.96, filter: "blur(4px)" }}
              animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
              exit={reduced ? undefined : { opacity: 0, y: -6, scale: 0.96, filter: "blur(4px)" }}
              transition={SPRING.liquidSettle}
              className="flex w-full max-w-[336px] flex-col items-center gap-2.5"
            >
              <m.div
                layout={!reduced}
                transition={{ layout: SPRING.liquidSettle }}
                style={{ ...CAPSULE_SHELL_STYLE, borderRadius: 16 }}
                className="flex w-full flex-col gap-2.5 border px-4 py-3.5"
              >
                <div className="flex items-center gap-2">
                  <PlatformLogo platform="claude" size={16} />
                  <span className="text-[13px] font-semibold">Claude · Momo</span>
                  <Presence initial={false}>
                    {scene === "bars" && (
                      <m.span
                        key="delta"
                        initial={reduced ? false : { opacity: 0, scale: 0.85 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={reduced ? undefined : { opacity: 0, scale: 0.85 }}
                        transition={CONTENT_SWAP_TRANSITION}
                        className="tnum rounded-full bg-jn-primary/20 px-2 py-0.5 font-mono text-[10.5px] font-bold text-jn-primary"
                      >
                        +4.2K
                      </m.span>
                    )}
                  </Presence>
                  <span className="flex-1" />
                  <span className="tnum font-mono text-[11px] opacity-65">
                    {scene === "expand" ? "展开态" : "今日 1.86M"}
                  </span>
                </div>

                <div className="flex flex-col gap-2">
                  <QuotaProgressBar label="5h 额度" percent={38} barClass="bg-jn-primary" reduced={reduced} />
                  <QuotaProgressBar label="7d 额度" percent={62} barClass="bg-jn-info" reduced={reduced} />
                </div>

                <Collapse open={scene === "expand"}>
                  <div className="grid grid-cols-3 gap-1.5 border-t border-white/10 pt-2">
                    {[
                      { k: "5h 余量", v: "62%" },
                      { k: "7d 余量", v: "38%" },
                      { k: "今日用量", v: "1.86M" },
                    ].map((item) => (
                      <span
                        key={item.k}
                        className="flex flex-col items-center rounded-lg bg-white/10 px-2 py-1 text-center"
                      >
                        <span className="text-[9.5px] opacity-65">{item.k}</span>
                        <span className="tnum font-mono text-[11px] font-semibold">{item.v}</span>
                      </span>
                    ))}
                  </div>
                </Collapse>
              </m.div>

              <Collapse open={scene !== "expand"}>
                <span className="inline-flex h-6 items-center gap-1.5 rounded-full border border-jn-line bg-jn-surface px-3 text-[10.5px] text-jn-text-2">
                  <Icon name="expand" size="xs" className="text-jn-text-3" />
                  进度条平滑充能 · 双击可展开完整账号详情
                </span>
              </Collapse>
            </m.div>
          )}
        </Presence>
      </div>

      {/* 3 幕互动时间轴 */}
      <DemoTimeline
        id="classic-hub-timeline"
        tone="neutral"
        items={CLASSIC_DEMO_SCENES}
        activeIndex={index}
        running={running}
        onSelect={(next) => {
          setDockPeek(false)
          setIndex(next)
        }}
      />
    </div>
  )
}

/** 二级页顶部宽幅沉浸舞台：单胶囊弹簧液态形变 + 磁吸贴边 + 氛围背光 + 滑动指示器（I-02 / I-03） */
export function CapsuleStudioStage({
  settings,
  linkage,
  previewState,
  onPreviewStateChange,
}: {
  settings: AppSettings
  linkage: IslandLinkageDto
  previewState: CapsuleStudioState
  onPreviewStateChange: (next: CapsuleStudioState) => void
}) {
  const previewGlide = useGlidePill({ selector: "button", background: "var(--jn-well)", skipActive: true })
  const reduced = useEffectiveReducedMotion()
  const [pokeToast, setPokeToast] = useState<string | null>(null)
  const [pokeExpr, setPokeExpr] = useState<BotExpr | null>(null)
  const [poking, setPoking] = useState(false)
  const [dockHoverPeek, setDockHoverPeek] = useState(false)
  const pokeCount = useRef(0)
  const pokeTimer = useRef(0)
  const hopTimer = useRef(0)

  useEffect(() => () => {
    window.clearTimeout(pokeTimer.current)
    window.clearTimeout(hopTimer.current)
  }, [])
  useEffect(() => {
    setDockHoverPeek(false)
  }, [previewState])

  const calmMode = settings.dnd || reduced
  const liveTokens = useLiveTokenDemo(!calmMode && previewState === "route" && Boolean(linkage.show_route_flow))

  const triggerPoke = () => {
    setPoking(true)
    window.clearTimeout(hopTimer.current)
    hopTimer.current = window.setTimeout(() => setPoking(false), 160)
    if (!linkage.poke_reaction) {
      setPokeToast("戳一戳已关闭")
      window.clearTimeout(pokeTimer.current)
      pokeTimer.current = window.setTimeout(() => setPokeToast(null), 1100)
      return
    }
    pokeCount.current += 1
    const triple = pokeCount.current >= 3
    if (triple) pokeCount.current = 0
    setPokeExpr(triple ? "drag" : "happy")
    setPokeToast(triple ? "连戳挤眼 > <" : "眨眼回应！")
    window.clearTimeout(pokeTimer.current)
    pokeTimer.current = window.setTimeout(() => {
      setPokeExpr(null)
      setPokeToast(null)
    }, triple ? 1800 : 950)
  }

  const presetId = detectCapsulePreset(linkage)
  const scaleFactor = settings.island_scale === 85 ? 0.9 : settings.island_scale === 115 ? 1.1 : 1
  const scaleLabel = settings.island_scale === 85 ? "85% 紧凑" : settings.island_scale === 115 ? "115% 大号" : "100% 标准"
  const opacityFactor = Math.max(0.6, Math.min(1, settings.island_opacity / 100))
  const warnAt = linkage.quota_warn_percent ?? 80

  const isDocked = previewState === "dock"
  const isCompactDock = isDocked && settings.island_horizontal_dock_full === false && !dockHoverPeek

  const expr: BotExpr =
    pokeExpr ??
    (previewState === "warn"
      ? "worry"
      : previewState === "theater"
        ? "happy"
        : isDocked
          ? "peek"
          : linkage.show_route_flow
            ? "work"
            : "idle")

  const contentKey = isCompactDock
    ? "compact"
    : previewState === "theater"
      ? `theater-${linkage.milestone_confetti && !calmMode ? "confetti" : "plain"}`
      : previewState === "warn"
        ? `warn-${warnAt}`
        : linkage.show_route_flow
          ? `route-${linkage.multi_tool_stack ? "multi" : "single"}`
          : "minimal"

  const showBubble =
    !isCompactDock &&
    (previewState === "route" ||
      (previewState === "warn" && linkage.quota_suggest_fallback) ||
      (previewState === "theater" && linkage.props_theater) ||
      (previewState === "dock" && linkage.automation_bubble))

  const windowSummary = [
    settings.always_on_top ? "置顶" : "不置顶",
    settings.dock_enabled
      ? settings.island_horizontal_dock_full !== false
        ? "贴边常显"
        : "贴边收起"
      : "自由移动",
    settings.dnd ? "免打扰" : null,
  ]
    .filter(Boolean)
    .join(" · ")

  return (
    <section className="relative flex w-full flex-col justify-between gap-4 overflow-hidden rounded-[26px] border border-jn-mint-2 bg-gradient-to-br from-jn-primary-wash via-jn-surface/75 to-jn-primary-soft/50 px-5 py-4 shadow-jn-surface">
      {/* 贴边模式下的顶部「屏幕边缘」磁吸导轨 */}
      <Presence initial={false}>
        {isDocked && (
          <m.div
            key="top-bezel-rail"
            aria-hidden
            initial={reduced ? false : { opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? undefined : { opacity: 0, y: -12 }}
            transition={SPRING.liquidSettle}
            className="pointer-events-none absolute inset-x-0 top-0 flex flex-col items-center"
          >
            <span className="h-[3px] w-full bg-gradient-to-r from-transparent via-jn-primary/45 to-transparent" />
            <span className="rounded-b-lg border border-t-0 border-jn-mint-2 bg-jn-surface/85 px-2.5 py-0.5 text-[10px] font-medium text-jn-text-3">
              屏幕顶部边缘 · {settings.island_horizontal_dock_full !== false ? "常显完整胶囊" : "自动收起小图标"}
            </span>
          </m.div>
        )}
      </Presence>

      {/* 舞台顶栏 */}
      <div className="relative z-10 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={triggerPoke}
          className="jn-interactive inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-full border border-jn-mint-2 bg-jn-surface px-3 text-[11.5px] font-semibold text-jn-primary-ink hover:bg-jn-primary-soft"
        >
          <m.span
            animate={calmMode ? undefined : { scale: [1, 1.35, 1], opacity: [0.85, 1, 0.85] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
            className={cn("size-1.5 rounded-full", previewState === "warn" ? "bg-jn-warning" : "bg-jn-primary")}
          />
          <Presence mode="wait" initial={false}>
            <m.span
              key={pokeToast ?? previewState}
              initial={reduced ? false : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? undefined : { opacity: 0, y: -4 }}
              transition={{ duration: DURATION.feedback, ease: EASE.standard }}
            >
              {pokeToast ??
                (previewState === "theater"
                  ? "小剧场实时预览 · 点击 Bot 试戳"
                  : previewState === "dock"
                    ? isCompactDock
                      ? "贴边收起态 · 悬停胶囊可探出"
                      : "贴边常显态 · 从屏幕顶边长出"
                    : "实时主题舞台 · 点击 Bot 试戳")}
            </m.span>
          </Presence>
        </button>

        <span className="flex-1" />

        {/* 带滑动药丸指示器的 4 态预览切换 */}
        <div
          ref={previewGlide}
          role="tablist"
          aria-label="胶囊预览状态"
          className="relative inline-flex h-[30px] items-center gap-0.5 rounded-full border border-jn-mint-2 bg-jn-surface p-[3px]"
        >
          {(
            [
              ["route", "写入流向"],
              ["warn", "额度预警"],
              ["dock", "贴边停靠"],
              ["theater", "小剧场"],
            ] as const
          ).map(([id, label]) => {
            const active = previewState === id
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onPreviewStateChange(id)}
                className={cn(
                  "jn-interactive jn-no-press relative isolate h-6 cursor-pointer rounded-full px-2.5 text-[11px] font-medium transition-colors",
                  active ? "font-semibold text-jn-on-primary" : "text-jn-text-2 hover:text-jn-text",
                )}
              >
                {active && (
                  <SlideIndicator
                    layoutId="capsule-studio-preview-tab"
                    radius={999}
                    className="-z-10 bg-jn-primary shadow-sm"
                  />
                )}
                <span>{label}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* 居中胶囊主角区：单壳体弹簧形变 + 氛围背光 + 持久分离气泡 */}
      <div className="relative flex min-h-[112px] items-center justify-center py-2">
        {/* 状态氛围径向背光 */}
        <m.div
          aria-hidden
          animate={{
            opacity: calmMode ? 0.1 : previewState === "warn" ? 0.24 : 0.17,
            y: isDocked ? -18 : 0,
            scale: isCompactDock ? 0.65 : scaleFactor,
          }}
          transition={SPRING.liquidSettle}
          style={{
            background: `radial-gradient(ellipse at center, ${ambientGlowColor(previewState)} 0%, transparent 72%)`,
          }}
          className="pointer-events-none absolute h-24 w-[420px] rounded-full blur-2xl"
        />

        <m.div
          animate={{
            scale: scaleFactor,
            opacity: opacityFactor,
            y: isDocked ? -16 : 0,
          }}
          transition={{
            scale: SPRING.liquidSettle,
            opacity: { duration: DURATION.dialog, ease: EASE.standard },
            y: SPRING.liquidSettle,
          }}
          className="relative z-10 flex items-center justify-center"
        >
        <m.div
          layout={!reduced}
          transition={{ layout: SPRING.island }}
          className="flex flex-wrap items-center justify-center gap-3"
        >
          {/* 持久化主胶囊壳体：跨所有状态与开关保持同一 DOM 节点，流畅拉伸 */}
          <m.div
            layout={!reduced}
            onClick={triggerPoke}
            onMouseEnter={() => {
              if (isDocked && settings.island_horizontal_dock_full === false) setDockHoverPeek(true)
            }}
            onMouseLeave={() => {
              if (dockHoverPeek) setDockHoverPeek(false)
            }}
            whileHover={reduced ? undefined : { scale: 1.018 }}
            whileTap={reduced ? undefined : { scale: 0.965 }}
            animate={{
              y: poking && !reduced ? -3.5 : 0,
              borderTopLeftRadius: isDocked ? 10 : 27,
              borderTopRightRadius: isDocked ? 10 : 27,
              borderBottomLeftRadius: isCompactDock ? 24 : 27,
              borderBottomRightRadius: isCompactDock ? 24 : 27,
            }}
            transition={{
              layout: SPRING.island,
              y: SPRING.tactile,
              borderTopLeftRadius: SPRING.island,
              borderTopRightRadius: SPRING.island,
              borderBottomLeftRadius: SPRING.island,
              borderBottomRightRadius: SPRING.island,
              scale: SPRING.tactile,
            }}
            style={CAPSULE_SHELL_STYLE}
            className={cn(
              "relative flex cursor-pointer items-center border transition-colors duration-300",
              isCompactDock ? "h-[48px] w-[48px] justify-center p-1" : "h-[54px] gap-2.5 pl-1.5 pr-5",
              previewState === "warn" ? "border-jn-warning/65" : "border-jn-primary/45",
            )}
          >
            <CelebrationSparks show={previewState === "theater" && Boolean(linkage.milestone_confetti)} reduced={calmMode} />

            {/* Bot 始终保持挂载与位置平滑跟随 */}
            <m.div layout="position" transition={SPRING.island} className="shrink-0">
              <Bot
                size={isCompactDock ? 36 : 42}
                ringWidth={isCompactDock ? 2.5 : 2.8}
                ringGap={1.6}
                rings={demoRings(previewState === "warn")}
                expr={expr}
                reduced={calmMode}
                pokeable={linkage.poke_reaction}
              />
            </m.div>

            {/* 胶囊内部文案区：popLayout + 轻微模糊焦点过渡，彻底消除硬切 */}
            <Presence mode="popLayout" initial={false}>
              {!isCompactDock && (
                <m.div
                  key={contentKey}
                  layout="position"
                  initial={reduced ? false : { opacity: 0, filter: "blur(5px)", scale: 0.94, x: 8 }}
                  animate={{ opacity: 1, filter: "blur(0px)", scale: 1, x: 0 }}
                  exit={reduced ? undefined : { opacity: 0, filter: "blur(5px)", scale: 0.94, x: -8 }}
                  transition={CONTENT_SWAP_TRANSITION}
                  className="flex items-center gap-2.5 whitespace-nowrap"
                >
                  {previewState === "theater" ? (
                    <>
                      <Icon name="celebrate" size="md" className="text-jn-warning" />
                      <span className="text-sm font-bold">今日突破 1.0M Token</span>
                      {linkage.milestone_confetti && !calmMode && (
                        <span className="rounded-full bg-jn-primary/20 px-2.5 py-0.5 text-[11px] font-semibold text-jn-primary">
                          里程碑彩带
                        </span>
                      )}
                    </>
                  ) : previewState === "warn" ? (
                    <>
                      <span className="tnum font-mono text-[13px] font-bold text-jn-warning">5h 额度 {warnAt}%</span>
                      <span className="rounded-full bg-jn-warning/20 px-2.5 py-0.5 text-[11px] font-semibold text-jn-warning">
                        已达预警阈值
                      </span>
                    </>
                  ) : linkage.show_route_flow ? (
                    <>
                      <PlatformLogo platform="claude" size={18} />
                      <Presence mode="popLayout" initial={false}>
                        {linkage.multi_tool_stack && (
                          <m.span
                            key="stack-codex"
                            initial={reduced ? false : { opacity: 0, scale: 0.5, x: -8 }}
                            animate={{ opacity: 1, scale: 1, x: 0 }}
                            exit={reduced ? undefined : { opacity: 0, scale: 0.5, x: -8 }}
                            transition={SPRING.island}
                            className="-ml-1.5 inline-flex size-5 items-center justify-center rounded-full border border-black/40 bg-white/15"
                          >
                            <PlatformLogo platform="codex" size={12} />
                          </m.span>
                        )}
                      </Presence>
                      <m.span
                        animate={calmMode ? undefined : { x: [0, 2.5, 0], opacity: [0.55, 1, 0.55] }}
                        transition={{ duration: 1.7, repeat: Infinity, ease: "easeInOut" }}
                        className="inline-flex opacity-70"
                      >
                        <Icon name="arrowRight" size="sm" />
                      </m.span>
                      <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-white/12 px-2.5 text-xs font-semibold">
                        <m.i
                          animate={calmMode ? undefined : { opacity: [0.6, 1, 0.6] }}
                          transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
                          className="size-1.5 rounded-full bg-jn-primary"
                        />
                        主力分组 · Momo
                      </span>
                      <AnimatedNumber
                        value={liveTokens}
                        format={(v) => `+${(v / 10).toFixed(1)}K`}
                        className="tnum font-mono text-sm font-bold"
                      />
                    </>
                  ) : (
                    <>
                      <span className="text-[13px] font-semibold">Momo</span>
                      <span className="tnum font-mono text-xs opacity-65">今日 1.86M</span>
                    </>
                  )}
                </m.div>
              )}
            </Presence>
          </m.div>

          {/* 持久化右侧分离气泡：状态切换只做宽度弹簧形变 + 模糊换词，不发生双气泡挤压跳动 */}
          <Presence mode="popLayout" initial={false}>
            {showBubble && (
              <m.div
                key="studio-detached-bubble"
                layout={!reduced}
                initial={reduced ? false : { opacity: 0, x: -20, scale: 0.82, filter: "blur(5px)" }}
                animate={{ opacity: 1, x: 0, scale: 1, filter: "blur(0px)" }}
                exit={reduced ? undefined : { opacity: 0, x: -20, scale: 0.82, filter: "blur(5px)" }}
                transition={{
                  layout: SPRING.island,
                  x: SPRING.island,
                  scale: SPRING.island,
                  opacity: CONTENT_SWAP_TRANSITION,
                  filter: CONTENT_SWAP_TRANSITION,
                }}
                style={{ ...BUBBLE_SHELL_STYLE, borderRadius: 21 }}
                className={cn(
                  "flex h-[42px] items-center overflow-hidden border px-3.5 text-xs font-semibold transition-colors duration-300",
                  previewState === "warn" ? "border-jn-warning/50" : "border-white/15",
                )}
              >
                <Presence mode="popLayout" initial={false}>
                  <m.span
                    key={previewState}
                    initial={reduced ? false : { opacity: 0, filter: "blur(4px)", y: 5 }}
                    animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
                    exit={reduced ? undefined : { opacity: 0, filter: "blur(4px)", y: -5 }}
                    transition={CONTENT_SWAP_TRANSITION}
                    className="inline-flex items-center gap-2 whitespace-nowrap"
                  >
                    <Icon
                      name={
                        previewState === "warn"
                          ? "shuffle"
                          : previewState === "theater"
                            ? "coffee"
                            : previewState === "dock"
                              ? "clock"
                              : "spark"
                      }
                      size="sm"
                      className={previewState === "theater" ? "text-jn-primary" : "text-jn-warning"}
                    />
                    <span>
                      {previewState === "warn"
                        ? "建议改用 Codex · 余 76%"
                        : previewState === "theater"
                          ? "深夜写码辛苦啦 · 记得喝口水"
                          : previewState === "dock"
                            ? "自动化任务等待额度恢复"
                            : "今日 1.86M · 5h 余 62%"}
                    </span>
                  </m.span>
                </Presence>
              </m.div>
            )}
          </Presence>

          {/* 贴边收起小图标时的旁白提示 */}
          <Presence mode="popLayout" initial={false}>
            {isCompactDock && (
              <m.span
                key="compact-dock-note"
                layout="position"
                initial={reduced ? false : { opacity: 0, x: -8, filter: "blur(4px)" }}
                animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
                exit={reduced ? undefined : { opacity: 0, x: -8, filter: "blur(4px)" }}
                transition={CONTENT_SWAP_TRANSITION}
                className="text-xs font-medium text-jn-primary-ink"
              >
                贴边已收起为小图标（悬停探出完整胶囊）
              </m.span>
            )}
          </Presence>
        </m.div>
        </m.div>
      </div>

      {/* 底部实时参数读数 */}
      <div className="relative z-10 flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-[11.5px]">
        <TelemetryItem label="当前预设" value={capsulePresetLabel(presetId)} accent />
        <TelemetryItem label="缩放" value={scaleLabel} accent />
        <TelemetryItem label="不透明度" value={`${Math.round(settings.island_opacity)}%`} accent />
        <TelemetryItem label="窗口" value={windowSummary} accent />
      </div>
    </section>
  )
}

/** 二级页顶部宽幅舞台：经典卡片形态实时预览（I-04） */
export function ClassicStudioStage({
  settings,
  previewState,
  onPreviewStateChange,
}: {
  settings: AppSettings
  previewState: ClassicStudioState
  onPreviewStateChange: (next: ClassicStudioState) => void
}) {
  const previewGlide = useGlidePill({ selector: "button", background: "var(--jn-well)", skipActive: true })
  const reduced = useEffectiveReducedMotion()
  const scaleFactor = settings.island_scale === 85 ? 0.9 : settings.island_scale === 115 ? 1.08 : 1
  const dockWidth = settings.island_shrink_scale === 75 ? 72 : settings.island_shrink_scale === 125 ? 112 : 90
  const opacityFactor = Math.max(0.6, Math.min(1, settings.island_opacity / 100))

  return (
    <section className="flex w-full flex-col justify-between gap-4 rounded-[26px] border border-jn-line bg-gradient-to-br from-jn-well via-jn-surface/80 to-jn-well px-5 py-4 shadow-jn-surface">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex h-7 items-center gap-1.5 rounded-full border border-jn-line bg-jn-surface px-3 text-[11.5px] font-semibold text-jn-text-2">
          <Icon name="eye" size="xs" />
          经典卡片形态预览 · 进度条与停靠条对照
        </span>
        <span className="flex-1" />
        <div
          ref={previewGlide}
          role="tablist"
          aria-label="经典卡片预览形态"
          className="relative inline-flex h-[30px] items-center gap-0.5 rounded-full border border-jn-line bg-jn-surface p-[3px]"
        >
          {(
            [
              ["collapsed", "收缩卡片"],
              ["expanded", "展开面板"],
              ["docked", "边缘停靠条"],
            ] as const
          ).map(([id, label]) => {
            const active = previewState === id
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onPreviewStateChange(id)}
                className={cn(
                  "jn-interactive jn-no-press relative isolate h-6 cursor-pointer rounded-full px-2.5 text-[11px] font-medium transition-colors",
                  active ? "font-semibold text-jn-on-primary" : "text-jn-text-2 hover:text-jn-text",
                )}
              >
                {active && (
                  <SlideIndicator
                    layoutId="classic-studio-preview-tab"
                    radius={999}
                    className="-z-10 bg-jn-primary shadow-sm"
                  />
                )}
                <span>{label}</span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="flex min-h-[112px] flex-wrap items-center justify-center gap-6 py-1.5">
        <Presence mode="popLayout" initial={false}>
          {previewState !== "docked" && (
            <m.div
              key="classic-studio-card"
              layout={!reduced}
              initial={reduced ? false : { opacity: 0, scale: 0.94, filter: "blur(4px)" }}
              animate={{ scale: scaleFactor, opacity: opacityFactor, filter: "blur(0px)" }}
              exit={reduced ? undefined : { opacity: 0, scale: 0.92, filter: "blur(4px)" }}
              transition={{ layout: SPRING.liquidSettle, scale: SPRING.liquidSettle, opacity: CONTENT_SWAP_TRANSITION }}
              style={{ ...CAPSULE_SHELL_STYLE, borderRadius: 18 }}
              className="flex w-full max-w-[344px] flex-col gap-2.5 border px-4 py-3.5"
            >
              <div className="flex items-center gap-2">
                <PlatformLogo platform="claude" size={16} />
                <span className="text-[13px] font-semibold">Claude · Momo</span>
                <span className="flex-1" />
                <span className="tnum font-mono text-[11.5px] opacity-65">今日 1.86M</span>
              </div>
              <QuotaProgressBar label="5h 额度" percent={38} barClass="bg-jn-primary" reduced={reduced} />
              <QuotaProgressBar label="7d 额度" percent={62} barClass="bg-jn-info" reduced={reduced} />
              <Collapse open={previewState === "expanded"}>
                <div className="grid grid-cols-3 gap-1.5 border-t border-white/10 pt-2">
                  {[
                    { k: "5h 余量", v: "62%" },
                    { k: "7d 余量", v: "38%" },
                    { k: "刷新间隔", v: `${settings.refresh_minutes}m` },
                  ].map((item) => (
                    <span key={item.k} className="flex flex-col items-center rounded-lg bg-white/10 py-1">
                      <span className="text-[10px] opacity-60">{item.k}</span>
                      <span className="tnum font-mono text-[11px] font-semibold">{item.v}</span>
                    </span>
                  ))}
                </div>
              </Collapse>
            </m.div>
          )}
        </Presence>

        <m.div
          layout={!reduced}
          transition={{ layout: SPRING.liquidSettle }}
          className="flex flex-col items-center justify-center gap-2.5 rounded-2xl border border-jn-line bg-jn-surface px-5 py-3.5 shadow-jn-surface"
        >
          <m.div
            animate={{ width: dockWidth, opacity: opacityFactor }}
            transition={SPRING.liquidSettle}
            style={CAPSULE_SHELL_STYLE}
            className="flex h-3 items-center gap-1 rounded-full border px-1"
          >
            <span className="h-1.5 w-[38%] rounded-full bg-jn-primary" />
            <span className="h-1.5 flex-1 rounded-full bg-jn-info" />
          </m.div>
          <span className="text-[11.5px] font-medium text-jn-text-2">
            贴边双色停靠条 · {settings.island_shrink_scale}%
          </span>
        </m.div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-[11.5px]">
        <TelemetryItem label="展开尺寸" value={`${settings.island_scale}%`} />
        <TelemetryItem label="停靠条尺寸" value={`${settings.island_shrink_scale}%`} />
        <TelemetryItem label="不透明度" value={`${Math.round(settings.island_opacity)}%`} />
        <TelemetryItem label="纯净模式" value="已自动隐藏 12 项胶囊专属开关" />
      </div>
    </section>
  )
}

function TelemetryItem({ label, value, accent = false }: { label: string; value: string; accent?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="text-jn-text-3">{label}</span>
      <span className={cn("font-semibold", accent ? "text-jn-primary-ink" : "text-jn-text-2")}>{value}</span>
    </span>
  )
}

function QuotaProgressBar({
  label,
  percent,
  barClass,
  reduced,
}: {
  label: string
  percent: number
  barClass: string
  reduced: boolean
}) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="w-11 shrink-0 text-[11px] opacity-65">{label}</span>
      <span className="block h-1.5 flex-1 overflow-hidden rounded-full bg-white/12">
        <m.span
          initial={reduced ? false : { scaleX: 0.25 }}
          animate={{ scaleX: 1 }}
          transition={SPRING.island}
          style={{ width: `${percent}%`, transformOrigin: "left" }}
          className={cn("block h-full rounded-full", barClass)}
        />
      </span>
      <span className="tnum w-8 shrink-0 text-right font-mono text-[11px] font-semibold">{percent}%</span>
    </div>
  )
}

function DemoTimeline({
  id,
  tone,
  items,
  activeIndex,
  running,
  onSelect,
}: {
  id: string
  tone: "primary" | "neutral"
  items: readonly { id: string; num: string; label: string }[]
  activeIndex: number
  running: boolean
  onSelect: (index: number) => void
}) {
  return (
    <div
      className={cn(
        "relative z-10 grid w-full gap-1 rounded-[14px] border bg-jn-surface p-1",
        items.length === 4 ? "grid-cols-4" : "grid-cols-3",
        tone === "primary" ? "border-jn-mint-2" : "border-jn-line",
      )}
    >
      {items.map((item, idx) => {
        const active = idx === activeIndex
        return (
          <button
            key={item.id}
            type="button"
            onClick={(event) => {
              event.stopPropagation()
              onSelect(idx)
            }}
            className="relative flex cursor-pointer flex-col gap-1 rounded-[10px] px-1.5 py-1.5 text-center transition-colors hover:bg-jn-well/40"
          >
            {active && (
              <SlideIndicator
                layoutId={id}
                radius={10}
                className={tone === "primary" ? "bg-jn-primary-wash" : "bg-jn-well"}
              />
            )}
            <span className="relative z-10 flex items-center justify-center gap-1 text-[11px]">
              <span className={cn("tnum font-mono text-[10px] font-bold", active ? "text-jn-primary" : "text-jn-text-3")}>
                {item.num}
              </span>
              <span
                className={cn(
                  "truncate",
                  active
                    ? tone === "primary"
                      ? "font-semibold text-jn-primary-ink"
                      : "font-semibold text-jn-text"
                    : "text-jn-text-2",
                )}
              >
                {item.label}
              </span>
            </span>
            <span
              className={cn(
                "relative z-10 block h-[2.5px] w-full overflow-hidden rounded-full",
                active ? (tone === "primary" ? "bg-jn-mint-2" : "bg-jn-track") : "bg-transparent",
              )}
            >
              {active && (
                <m.span
                  key={`${item.id}-${running ? "run" : "hold"}`}
                  initial={running ? { scaleX: 0 } : { scaleX: 1 }}
                  animate={{ scaleX: 1 }}
                  transition={running ? { duration: SCENE_MS / 1000, ease: "linear" } : { duration: 0 }}
                  style={{ transformOrigin: "left" }}
                  className="block h-full w-full rounded-full bg-jn-primary"
                />
              )}
            </span>
          </button>
        )
      })}
    </div>
  )
}

export function MiniCapsuleAvatar({ happy = false }: { happy?: boolean }) {
  return (
    <span
      style={CAPSULE_SHELL_STYLE}
      aria-hidden
      className="grid size-8 shrink-0 place-items-center rounded-[11px] border border-jn-mint-2"
    >
      <Bot size={26} ringWidth={2} ringGap={1} rings={demoRings(false)} expr={happy ? "happy" : "work"} reduced />
    </span>
  )
}

export function SectionCard({
  icon,
  title,
  subtitle,
  badge,
  right,
  neutralIcon = false,
  className,
  children,
}: {
  icon: Parameters<typeof Icon>[0]["name"]
  title: string
  subtitle?: string
  badge?: string
  right?: ReactNode
  neutralIcon?: boolean
  className?: string
  children: ReactNode
}) {
  return (
    <section className={cn("flex w-full flex-col gap-3.5 rounded-jn-card border border-jn-line bg-jn-surface p-5 shadow-jn-surface", className)}>
      <header className="flex items-center gap-2.5">
        <span
          className={cn(
            "grid size-8 shrink-0 place-items-center rounded-[10px]",
            neutralIcon ? "bg-jn-well text-jn-text-2" : "bg-jn-primary-wash text-jn-primary",
          )}
        >
          <Icon name={icon} size="sm" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <div className="flex items-center gap-2">
            <h2 className="text-[14.5px] font-bold text-jn-text">{title}</h2>
            {badge && (
              <span className="rounded-full bg-jn-primary-soft px-2 py-0.5 text-[10.5px] font-semibold text-jn-primary-ink">
                {badge}
              </span>
            )}
          </div>
          {subtitle && <p className="text-[11.5px] text-jn-text-3">{subtitle}</p>}
        </div>
        {right && <div className="shrink-0">{right}</div>}
      </header>
      {children}
    </section>
  )
}
