import type React from "react"
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion"
import { JN, splitCaptionSegments } from "../theme"
import { JoinLoopEmblem } from "./BrandKit"

/**
 * 全局深色硬件风舞台背景（微网格 + 呼吸双色极光 + 暗角 + 右下角演示数据标识）
 */
export const StageBackdrop: React.FC<{
  accent?: "emerald" | "cyan" | "amber" | "crimson"
  showDemoWatermark?: boolean
}> = ({ accent = "emerald", showDemoWatermark = true }) => {
  const frame = useCurrentFrame()
  const glowColor =
    accent === "cyan"
      ? "rgba(90, 200, 250, 0.16)"
      : accent === "amber"
        ? "rgba(245, 184, 61, 0.15)"
        : accent === "crimson"
          ? "rgba(255, 107, 111, 0.16)"
          : "rgba(61, 214, 140, 0.16)"

  const driftX = Math.sin(frame * 0.012) * 55
  const driftY = Math.cos(frame * 0.01) * 35

  return (
    <AbsoluteFill style={{ backgroundColor: JN.stage, overflow: "hidden" }}>
      {/* 柔和双极光 */}
      <div
        style={{
          position: "absolute",
          left: 260 + driftX,
          top: -220 + driftY,
          width: 1050,
          height: 760,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${glowColor} 0%, transparent 68%)`,
          filter: "blur(36px)",
        }}
      />
      <div
        style={{
          position: "absolute",
          right: -180 - driftX * 0.7,
          bottom: -260,
          width: 960,
          height: 760,
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(57, 135, 229, 0.11) 0%, transparent 68%)",
          filter: "blur(42px)",
        }}
      />

      {/* 极细工程点阵线 */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.024) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.024) 1px, transparent 1px)",
          backgroundSize: "64px 64px",
          maskImage: "radial-gradient(ellipse 80% 75% at 50% 48%, #000 35%, transparent 100%)",
          WebkitMaskImage: "radial-gradient(ellipse 80% 75% at 50% 48%, #000 35%, transparent 100%)",
        }}
      />

      {showDemoWatermark && (
        <div
          style={{
            position: "absolute",
            right: 36,
            bottom: 24,
            fontSize: 13,
            letterSpacing: "0.08em",
            color: "rgba(236, 241, 238, 0.28)",
            fontFamily: JN.fontSans,
            fontWeight: 500,
          }}
        >
          演示数据 · Jolu Desktop
        </div>
      )}
    </AbsoluteFill>
  )
}

/**
 * 章节左上角品牌胶囊导览头（带活体双环徽标 + 章节编号与主副标题）
 */
export const SceneHeader: React.FC<{
  badge: string
  title: string
  highlight?: string
  subtitle?: string
  align?: "left" | "center"
}> = ({ badge, title, highlight, subtitle, align = "left" }) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const enter = spring({ frame, fps, config: { damping: 16, stiffness: 150 } })

  return (
    <div
      style={{
        position: "absolute",
        left: align === "center" ? 120 : 88,
        right: align === "center" ? 120 : undefined,
        top: 56,
        display: "flex",
        flexDirection: "column",
        alignItems: align === "center" ? "center" : "flex-start",
        textAlign: align,
        gap: 12,
        opacity: clampFade(frame, 0, 14),
        transform: `translateY(${(1 - enter) * 22}px)`,
        zIndex: 20,
      }}
    >
      <div
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 10,
          padding: "6px 16px 6px 10px",
          borderRadius: 999,
          background: "rgba(21, 25, 23, 0.88)",
          border: "1px solid rgba(61, 214, 140, 0.32)",
          boxShadow: "0 8px 24px rgba(0,0,0,0.35)",
        }}
      >
        <JoinLoopEmblem size={22} frame={frame} fps={fps} glow={false} />
        <span style={{ fontFamily: JN.fontMono, fontSize: 14, fontWeight: 700, color: JN.primary }}>
          {badge}
        </span>
      </div>

      <div
        style={{
          fontSize: 46,
          fontWeight: 850,
          lineHeight: 1.16,
          letterSpacing: "-0.02em",
          color: JN.text,
          fontFamily: JN.fontSans,
        }}
      >
        {title}
        {highlight && (
          <span
            style={{
              marginLeft: 12,
              color: JN.primary,
              textShadow: "0 0 32px rgba(61, 214, 140, 0.28)",
            }}
          >
            {highlight}
          </span>
        )}
      </div>

      {subtitle && (
        <div style={{ fontSize: 20, color: JN.text2, maxWidth: 980, lineHeight: 1.45 }}>{subtitle}</div>
      )}
    </div>
  )
}

function clampFade(frame: number, start: number, dur: number): number {
  return interpolate(frame, [start, start + dur], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  })
}

/**
 * 广播级底部同步字幕条（自动按旁白分句跟进）
 */
export const SceneSubtitle: React.FC<{
  text: string
  voiceDelayFrames: number
  voiceFrames: number
  durationInFrames: number
}> = ({ text, voiceDelayFrames, voiceFrames, durationInFrames }) => {
  const frame = useCurrentFrame()
  const segments = splitCaptionSegments(text, voiceDelayFrames, voiceFrames)
  const current = segments.find((s) => frame >= s.from && frame < s.to)
  if (!current) return null

  const enterOp = interpolate(frame, [current.from, current.from + 6], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  })
  const exitOp = interpolate(frame, [durationInFrames - 10, durationInFrames], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  })

  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 34,
        display: "flex",
        justifyContent: "center",
        pointerEvents: "none",
        zIndex: 50,
        opacity: enterOp * exitOp,
      }}
    >
      <div
        style={{
          maxWidth: 1420,
          padding: "11px 28px",
          borderRadius: 999,
          background: "rgba(9, 12, 11, 0.84)",
          border: "1px solid rgba(255, 255, 255, 0.11)",
          boxShadow: "0 14px 36px rgba(0, 0, 0, 0.55)",
          fontSize: 24,
          fontWeight: 600,
          letterSpacing: "0.01em",
          color: "#F3F7F5",
          fontFamily: JN.fontSans,
          textAlign: "center",
        }}
      >
        {current.text}
      </div>
    </div>
  )
}

/**
 * 幕间柔和淡入淡出包装器
 */
export const SceneTransitionShell: React.FC<{
  durationInFrames: number
  children: React.ReactNode
}> = ({ durationInFrames, children }) => {
  const frame = useCurrentFrame()
  const fadeIn = interpolate(frame, [0, 12], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  })
  const fadeOut = interpolate(frame, [durationInFrames - 12, durationInFrames], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  })
  return <AbsoluteFill style={{ opacity: fadeIn * fadeOut }}>{children}</AbsoluteFill>
}

/**
 * 矢量演示鼠标指针（带点击缩放与绿色涟漪）
 */
export const DemoCursor: React.FC<{
  x: number
  y: number
  clicking?: boolean
  rippleProgress?: number
  visible?: boolean
}> = ({ x, y, clicking = false, rippleProgress = 0, visible = true }) => {
  if (!visible) return null
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        pointerEvents: "none",
        zIndex: 60,
      }}
    >
      {rippleProgress > 0 && rippleProgress < 1 && (
        <div
          style={{
            position: "absolute",
            left: -28,
            top: -28,
            width: 56,
            height: 56,
            borderRadius: "50%",
            border: `2.5px solid ${JN.primary}`,
            opacity: 1 - rippleProgress,
            transform: `scale(${0.35 + rippleProgress * 1.35})`,
          }}
        />
      )}
      <svg
        width={34}
        height={34}
        viewBox="0 0 32 32"
        style={{
          transform: `scale(${clicking ? 0.86 : 1})`,
          filter: "drop-shadow(0 6px 14px rgba(0,0,0,0.65))",
        }}
      >
        <path
          d="M5 3L26 14.5L16.2 17.4L12.5 27L5 3Z"
          fill="#FFFFFF"
          stroke="#0B0E0D"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  )
}
