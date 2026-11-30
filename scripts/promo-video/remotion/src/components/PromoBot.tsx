import type React from "react"
import { JN } from "../theme"
import { PlatformBadge } from "./BrandKit"

/**
 * 100% 帧确定性的 Jolu 胶囊灵动岛与小机器人（对齐 Bot.tsx / BotPropsOverlay.tsx / QuickActionWheel.tsx / CapsuleGateway.tsx）
 */
export type PromoBotExpr =
  | "idle"
  | "look"
  | "work"
  | "refresh"
  | "happy"
  | "surprise"
  | "drag"
  | "peek"
  | "worry"
  | "sad"
  | "error"
  | "sleep"
  | "reset"
  | "wait"
  | "relay"

export type PromoBotProp = "none" | "utensils" | "piggy" | "confetti" | "coffee" | "gift" | "medal"

const EYE_COLORS: Record<PromoBotExpr, string> = {
  idle: "#FFFFFF",
  look: "#FFFFFF",
  work: JN.primary,
  refresh: "#7DD8FF",
  happy: JN.primary,
  surprise: "#FFFFFF",
  drag: "#FFFFFF",
  peek: "#FFFFFF",
  worry: JN.warning,
  sad: JN.danger,
  error: JN.danger,
  sleep: "#8E8E93",
  reset: JN.primary,
  wait: JN.warning,
  relay: JN.cyan,
}

function renderEyeShape(expr: PromoBotExpr, cx: number, cy: number, F: number, flip: boolean, blinkScaleY = 1) {
  const color = EYE_COLORS[expr]
  const sw = Math.max(1.8, F * 0.065)
  const strokeProps = {
    fill: "none",
    stroke: color,
    strokeWidth: sw,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  }

  if (blinkScaleY < 0.25) {
    const w = F * 0.22
    return <rect x={cx - w / 2} y={cy - sw / 2} width={w} height={sw} rx={sw / 2} fill={color} />
  }

  switch (expr) {
    case "happy":
      return (
        <path
          d={`M ${cx - F * 0.105} ${cy + F * 0.045} Q ${cx} ${cy - F * 0.105} ${cx + F * 0.105} ${cy + F * 0.045}`}
          {...strokeProps}
        />
      )
    case "sad":
      return (
        <path
          d={`M ${cx - F * 0.1} ${cy - F * 0.04} Q ${cx} ${cy + F * 0.1} ${cx + F * 0.1} ${cy - F * 0.04}`}
          {...strokeProps}
        />
      )
    case "drag": {
      const a = F * 0.065
      const b = F * 0.08
      const s = flip ? -1 : 1
      return <path d={`M ${cx - a * s} ${cy - b} L ${cx + a * s} ${cy} L ${cx - a * s} ${cy + b}`} {...strokeProps} />
    }
    case "error": {
      const a = F * 0.072
      return (
        <path
          d={`M ${cx - a} ${cy - a} L ${cx + a} ${cy + a} M ${cx + a} ${cy - a} L ${cx - a} ${cy + a}`}
          {...strokeProps}
        />
      )
    }
    case "surprise":
      return <circle cx={cx} cy={cy} r={F * 0.098} fill={color} />
    case "sleep": {
      const w = F * 0.22
      return <rect x={cx - w / 2} y={cy - sw / 2} width={w} height={sw} rx={sw / 2} fill={color} />
    }
    case "worry": {
      const w = F * 0.145
      const h = F * 0.22 * blinkScaleY
      return <rect x={cx - w / 2} y={cy - h * 0.38} width={w} height={h} rx={w * 0.45} fill={color} />
    }
    case "reset": {
      const r = F * 0.115
      const k = r * 0.18
      return (
        <path
          d={`M ${cx} ${cy - r} Q ${cx + k} ${cy - k} ${cx + r} ${cy} Q ${cx + k} ${cy + k} ${cx} ${cy + r} Q ${cx - k} ${cy + k} ${cx - r} ${cy} Q ${cx - k} ${cy - k} ${cx} ${cy - r} Z`}
          fill={color}
        />
      )
    }
    default: {
      const w = F * 0.145
      const hFactor = expr === "wait" ? 0.58 : expr === "work" || expr === "relay" ? 0.88 : 1
      const h = F * 0.3 * hFactor * blinkScaleY
      return <rect x={cx - w / 2} y={cy - h / 2} width={w} height={h} rx={w / 2} fill={color} />
    }
  }
}

const CONFETTI_BITS = [
  { dx: -0.62, dy: -0.52, c: "#3DD68C", r: -24 },
  { dx: 0.62, dy: -0.56, c: "#F5B83D", r: 30 },
  { dx: -0.78, dy: 0.08, c: "#5AC8FA", r: 45 },
  { dx: 0.78, dy: 0.05, c: "#FF6B6F", r: -35 },
  { dx: -0.38, dy: -0.76, c: "#A882FF", r: 12 },
  { dx: 0.42, dy: -0.72, c: "#3DD68C", r: -18 },
]

export const PromoBotPropBadge: React.FC<{
  prop: PromoBotProp
  size: number
  frame: number
}> = ({ prop, size, frame }) => {
  if (prop === "none") return null
  const badge = Math.max(22, Math.round(size * 0.44))
  const bob = Math.sin(frame * 0.16) * 2.5

  if (prop === "confetti") {
    return (
      <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        {CONFETTI_BITS.map((b, i) => {
          const burst = Math.min(1, (frame % 60) / 22)
          return (
            <span
              key={i}
              style={{
                position: "absolute",
                left: "50%",
                top: "50%",
                width: Math.max(6, size * 0.09),
                height: Math.max(4, size * 0.05),
                borderRadius: 3,
                background: b.c,
                transform: `translate(${b.dx * size * 0.62 * burst}px, ${b.dy * size * 0.62 * burst}px) rotate(${b.r + frame * 3}deg)`,
              }}
            />
          )
        })}
      </div>
    )
  }

  return (
    <div
      style={{
        position: "absolute",
        right: -badge * 0.18,
        top: -badge * 0.16 + bob,
        width: badge,
        height: badge,
        filter: "drop-shadow(0 6px 12px rgba(0,0,0,0.55))",
      }}
    >
      <svg viewBox="0 0 20 20" width={badge} height={badge}>
        {prop === "utensils" && (
          <>
            <circle cx="10" cy="10" r="8.5" fill="#18201D" stroke="#F5B83D" strokeWidth="1.5" />
            <path
              d="M7 5v5m-1.5-5v3a1.5 1.5 0 0 0 3 0V5M7 10v5M13.5 5v10m0-10c1.5 1 1.5 4 0 5"
              fill="none"
              stroke="#F5B83D"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </>
        )}
        {prop === "piggy" && (
          <>
            <circle cx="10" cy="10" r="8" fill="#F5B83D" />
            <circle cx="10" cy="10" r="5.6" fill="none" stroke="#FFF2C2" strokeWidth="1.2" />
            <text x="10" y="13.4" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#1A1508">
              $
            </text>
          </>
        )}
        {prop === "coffee" && (
          <>
            <circle cx="10" cy="10" r="8.5" fill="#18201D" stroke="#D49A6A" strokeWidth="1.4" />
            <path
              d="M7.5 5.2c0-1 .8-1.3.8-2.2M11 5.2c0-1 .8-1.3.8-2.2"
              fill="none"
              stroke="#C9D2CE"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
            <path d="M5.5 7.5h7.5v4.5a3 3 0 0 1-3 3H8.5a3 3 0 0 1-3-3Z" fill="#D49A6A" />
            <path d="M13 8.5h1.5a1.4 1.4 0 0 1 0 2.8H13" fill="none" stroke="#D49A6A" strokeWidth="1.4" />
          </>
        )}
        {prop === "gift" && (
          <>
            <rect x="3" y="8" width="14" height="9" rx="2" fill="#FF6B6F" />
            <rect x="2" y="6" width="16" height="3.2" rx="1.2" fill="#FF8588" />
            <rect x="9" y="6" width="2" height="11" fill="#F5B83D" />
          </>
        )}
        {prop === "medal" && (
          <>
            <path d="M7 3l3 5 3-5" fill="none" stroke="#5AC8FA" strokeWidth="1.8" strokeLinecap="round" />
            <circle cx="10" cy="12.5" r="4.8" fill="#3DD68C" />
          </>
        )}
      </svg>
    </div>
  )
}

export const PromoBot: React.FC<{
  size?: number
  expr?: PromoBotExpr
  prop?: PromoBotProp
  p5h?: number
  p7d?: number
  gazeX?: number
  gazeY?: number
  blink?: number
  frame?: number
}> = ({
  size = 84,
  expr = "idle",
  prop = "none",
  p5h = 42,
  p7d = 64,
  gazeX = 0,
  gazeY = 0,
  blink = 1,
  frame = 0,
}) => {
  const ringW = Math.max(3, size * 0.058)
  const ringGap = Math.max(2.5, size * 0.036)
  const outerR = size / 2 - ringW / 2 - 1
  const innerR = outerR - ringW - ringGap
  const F = (innerR - ringW / 2 - ringGap * 1.15) * 2
  const c = size / 2
  const eyeColor = EYE_COLORS[expr]

  const cOuter = 2 * Math.PI * outerR
  const cInner = 2 * Math.PI * innerR
  const ring5Color = p5h >= 80 ? JN.warning : expr === "relay" ? JN.cyan : JN.primary
  const ring7Color = JN.infoBlue

  const gx = Math.max(-1, Math.min(1, gazeX)) * F * 0.14
  const gy = Math.max(-1, Math.min(1, gazeY)) * F * 0.12
  const gap = F * 0.165

  return (
    <div style={{ position: "relative", width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ overflow: "visible" }}>
        {/* 7d 外圈 */}
        <circle cx={c} cy={c} r={outerR} fill="none" stroke="rgba(255,255,255,0.09)" strokeWidth={ringW} />
        <circle
          cx={c}
          cy={c}
          r={outerR}
          fill="none"
          stroke={ring7Color}
          strokeWidth={ringW}
          strokeLinecap="round"
          strokeDasharray={`${(cOuter * Math.min(100, p7d)) / 100} ${cOuter}`}
          transform={`rotate(-90 ${c} ${c})`}
        />
        {/* 5h 内圈 */}
        <circle cx={c} cy={c} r={innerR} fill="none" stroke="rgba(255,255,255,0.09)" strokeWidth={ringW} />
        <circle
          cx={c}
          cy={c}
          r={innerR}
          fill="none"
          stroke={ring5Color}
          strokeWidth={ringW}
          strokeLinecap="round"
          strokeDasharray={`${(cInner * Math.min(100, p5h)) / 100} ${cInner}`}
          transform={`rotate(-90 ${c} ${c})`}
        />

        {/* 黑曜石脸盘 + 底部状态反光 */}
        <circle cx={c} cy={c} r={F / 2} fill="#080B0A" stroke="rgba(255,255,255,0.1)" strokeWidth={1} />
        <circle
          cx={c}
          cy={c}
          r={F / 2 - 1}
          fill="none"
          style={{ filter: `drop-shadow(0 0 ${Math.round(size * 0.12)}px ${eyeColor}66)` }}
        />

        {/* 双眼（支持视线偏移与眨眼） */}
        <g
          transform={`translate(${c + gx}, ${c + gy})`}
          style={{ filter: `drop-shadow(0 0 ${Math.max(4, F * 0.12)}px ${eyeColor}88)` }}
        >
          {renderEyeShape(expr, -gap, 0, F, false, blink)}
          {renderEyeShape(expr, gap, 0, F, true, blink)}
        </g>
      </svg>

      <PromoBotPropBadge prop={prop} size={size} frame={frame} />
    </div>
  )
}

/**
 * R2 黑曜石胶囊灵动岛一体组件（支持收缩态、转发流向态、液体分离气泡、快捷动作栏）
 */
export const ObsidianCapsule: React.FC<{
  scale?: number
  expr?: PromoBotExpr
  prop?: PromoBotProp
  p5h?: number
  p7d?: number
  gazeX?: number
  gazeY?: number
  blink?: number
  frame?: number
  title?: string
  subtitle?: string
  rightMetric?: string
  relayRoute?: { agentId: string; agentLabel: string; target: string; stateText: string; tone?: "cyan" | "green" | "amber" } | null
  sessionBubbleCount?: number | null
  bubbleDetachProgress?: number
  wiredAgents?: string[]
  glowTone?: "green" | "cyan" | "amber" | "red" | "idle"
}> = ({
  scale = 1,
  expr = "work",
  prop = "none",
  p5h = 42,
  p7d = 63,
  gazeX = 0,
  gazeY = 0,
  blink = 1,
  frame = 0,
  title = "Claude · 主力订阅",
  subtitle = "5h 42% · 3h 28m 重置",
  rightMetric = "+48.2K",
  relayRoute = null,
  sessionBubbleCount = null,
  bubbleDetachProgress = 1,
  wiredAgents = ["claude", "codex", "gemini"],
  glowTone = "green",
}) => {
  const glowMap = {
    green: "rgba(61, 214, 140, 0.35)",
    cyan: "rgba(90, 200, 250, 0.38)",
    amber: "rgba(245, 184, 61, 0.38)",
    red: "rgba(255, 107, 111, 0.42)",
    idle: "rgba(255, 255, 255, 0.08)",
  }

  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: Math.round(14 * bubbleDetachProgress),
        transform: `scale(${scale})`,
        transformOrigin: "center center",
      }}
    >
      {/* 主黑曜石硬件壳体 */}
      <div
        style={{
          position: "relative",
          display: "flex",
          alignItems: "center",
          gap: 14,
          height: 68,
          padding: "0 20px 0 11px",
          borderRadius: 999,
          background: "#0B0E0D",
          border: "1px solid rgba(255, 255, 255, 0.11)",
          boxShadow: `inset 0 1px 0 rgba(255,255,255,0.14), 0 18px 42px rgba(0,0,0,0.68), 0 8px 26px ${glowMap[glowTone]}`,
          color: JN.text,
          fontFamily: JN.fontSans,
        }}
      >
        <PromoBot
          size={50}
          expr={expr}
          prop={prop}
          p5h={p5h}
          p7d={p7d}
          gazeX={gazeX}
          gazeY={gazeY}
          blink={blink}
          frame={frame}
        />

        {relayRoute ? (
          <div style={{ display: "flex", alignItems: "center", gap: 10, whiteSpace: "nowrap" }}>
            <PlatformBadge id={relayRoute.agentId} size={24} bg={false} />
            <span style={{ fontSize: 16, fontWeight: 700, color: JN.text }}>{relayRoute.agentLabel}</span>
            <span style={{ color: JN.text3, fontWeight: 700 }}>→</span>
            <span style={{ fontFamily: JN.fontMono, fontSize: 15, fontWeight: 600, color: JN.cyan }}>
              {relayRoute.target}
            </span>
            <span
              style={{
                marginLeft: 6,
                padding: "3px 10px",
                borderRadius: 999,
                fontSize: 13,
                fontWeight: 700,
                background:
                  relayRoute.tone === "amber"
                    ? JN.warningSoft
                    : relayRoute.tone === "green"
                      ? JN.primarySoft
                      : JN.cyanSoft,
                color:
                  relayRoute.tone === "amber"
                    ? JN.warning
                    : relayRoute.tone === "green"
                      ? JN.primary
                      : JN.cyan,
              }}
            >
              {relayRoute.stateText}
            </span>
          </div>
        ) : (
          <>
            <div style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 185 }}>
              <span style={{ fontSize: 16, fontWeight: 700, letterSpacing: "-0.01em" }}>{title}</span>
              <span style={{ fontSize: 13, color: JN.text2, fontFamily: JN.fontMono }}>{subtitle}</span>
            </div>

            <div
              style={{
                padding: "4px 11px",
                borderRadius: 999,
                background: JN.primarySoft,
                color: JN.primary,
                fontFamily: JN.fontMono,
                fontSize: 14,
                fontWeight: 700,
              }}
            >
              {rightMetric}
            </div>
          </>
        )}

        {wiredAgents.length > 0 && (
          <div style={{ display: "flex", alignItems: "center", marginLeft: 4 }}>
            {wiredAgents.slice(0, 3).map((ag, idx) => (
              <div
                key={ag}
                style={{
                  marginLeft: idx === 0 ? 0 : -7,
                  borderRadius: 999,
                  border: "2px solid #0B0E0D",
                  background: "#151917",
                }}
              >
                <PlatformBadge id={ag} size={24} bg />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 液体分离并发会话气泡 */}
      {sessionBubbleCount != null && bubbleDetachProgress > 0.05 && (
        <div
          style={{
            height: 56,
            padding: "0 18px",
            borderRadius: 999,
            background: "#0B0E0D",
            border: "1px solid rgba(61, 214, 140, 0.35)",
            boxShadow: "inset 0 1px 0 rgba(255,255,255,0.12), 0 14px 32px rgba(0,0,0,0.6)",
            display: "flex",
            alignItems: "center",
            gap: 8,
            opacity: Math.min(1, bubbleDetachProgress * 1.3),
            transform: `translateX(${(1 - bubbleDetachProgress) * -28}px) scale(${0.7 + 0.3 * bubbleDetachProgress})`,
          }}
        >
          <span
            style={{
              width: 9,
              height: 9,
              borderRadius: "50%",
              background: JN.primary,
              boxShadow: `0 0 10px ${JN.primary}`,
            }}
          />
          <span style={{ fontFamily: JN.fontMono, fontSize: 15, fontWeight: 700, color: JN.text }}>
            {sessionBubbleCount} 并发会话
          </span>
        </div>
      )}
    </div>
  )
}

/**
 * R2-I-06 长按 380ms 呼出的 5 格一体式硬件快捷动作栏
 */
export const QuickActionBarDemo: React.FC<{
  activeIndex: number
  openProgress: number
}> = ({ activeIndex, openProgress }) => {
  const actions = [
    { id: "checkin", label: "全部签到", glyph: "✓" },
    { id: "refresh", label: "刷新额度", glyph: "↻" },
    { id: "relay", label: "启停中转", glyph: "⚡" },
    { id: "session", label: "打开会话", glyph: "💬" },
    { id: "auto", label: "建自动化", glyph: "⏱" },
  ]
  const clampedIdx = Math.max(0, Math.min(actions.length - 1, activeIndex))
  const tileW = 92
  const gap = 6
  const pad = 8

  return (
    <div
      style={{
        opacity: openProgress,
        transform: `translateY(${(1 - openProgress) * -14}px) scale(${0.92 + 0.08 * openProgress})`,
        background: "#0B0E0D",
        border: "1px solid rgba(255,255,255,0.12)",
        borderRadius: 22,
        padding: `${pad}px ${pad}px 10px`,
        boxShadow: "0 24px 60px rgba(0,0,0,0.75), 0 0 0 1px rgba(61,214,140,0.16)",
        width: pad * 2 + actions.length * tileW + (actions.length - 1) * gap,
      }}
    >
      <div style={{ position: "relative", display: "flex", gap }}>
        {/* 共享平滑滑块 */}
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: tileW,
            height: 68,
            borderRadius: 14,
            background: "rgba(61, 214, 140, 0.16)",
            border: "1px solid rgba(61, 214, 140, 0.48)",
            transform: `translateX(${clampedIdx * (tileW + gap)}px)`,
          }}
        />
        {actions.map((item, idx) => {
          const active = idx === Math.round(clampedIdx)
          return (
            <div
              key={item.id}
              style={{
                position: "relative",
                width: tileW,
                height: 68,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
                color: active ? JN.primary : JN.text2,
              }}
            >
              <span style={{ fontSize: 20, fontWeight: 800 }}>{item.glyph}</span>
              <span style={{ fontSize: 13, fontWeight: 700 }}>{item.label}</span>
            </div>
          )
        })}
      </div>

      <div
        style={{
          marginTop: 8,
          paddingTop: 7,
          borderTop: "1px solid rgba(255,255,255,0.07)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
          fontSize: 12.5,
          color: JN.primaryInk,
          fontWeight: 600,
        }}
      >
        <span style={{ width: 6, height: 6, borderRadius: "50%", background: JN.primary }} />
        <span>松手执行 · {actions[Math.round(clampedIdx)].label}</span>
      </div>
    </div>
  )
}
