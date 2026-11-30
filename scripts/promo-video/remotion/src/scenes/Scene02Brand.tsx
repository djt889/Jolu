import type React from "react"
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion"
import { JoinLoopEmblem, StartupBrandReveal } from "../components/BrandKit"
import { PromoBot } from "../components/PromoBot"
import { StageBackdrop } from "../components/StageChrome"
import { JN } from "../theme"

interface SceneProps {
  durationInFrames: number
}

/**
 * S02 · 品牌亮相：
 * 承接中心绿光点 → 复用 Jolu 启动页同源 welcome → Jolu 手写揭示动画 + 图标浮现
 * → 亮出大字「把 AI 编程工具，真正管在一处」，同时双环徽标与灵动岛导览小机器人点亮。
 */
export const Scene02Brand: React.FC<SceneProps> = () => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()

  // 启动手写揭示完成后整体优雅上移，让出主标语空间
  const liftY = interpolate(frame, [88, 128], [0, -108], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  })

  const sloganPop = spring({
    frame: Math.max(0, frame - 98),
    fps,
    config: { damping: 15, stiffness: 150 },
  })
  const sloganOpacity = interpolate(frame, [96, 114], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  })

  const pillsOpacity = interpolate(frame, [132, 154], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  })

  return (
    <AbsoluteFill>
      <StageBackdrop accent="emerald" showDemoWatermark={false} />

      {/* 开场绿光扩散光环 */}
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "50%",
          width: 720,
          height: 720,
          marginLeft: -360,
          marginTop: -360,
          borderRadius: "50%",
          border: "2px solid rgba(61, 214, 140, 0.45)",
          opacity: interpolate(frame, [0, 42], [0.85, 0], { extrapolateRight: "clamp" }),
          transform: `scale(${interpolate(frame, [0, 42], [0.1, 1.55], { extrapolateRight: "clamp" })})`,
        }}
      />

      {/* 居中手写揭示区 */}
      <AbsoluteFill
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div style={{ transform: `translateY(${liftY}px)` }}>
          <StartupBrandReveal frame={frame} fps={fps} scale={1.78} />
        </div>

        {/* 主标语 */}
        <div
          style={{
            marginTop: -24,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 24,
            opacity: sloganOpacity,
            transform: `translateY(${(1 - sloganPop) * 34}px)`,
          }}
        >
          <div
            style={{
              fontSize: 72,
              fontWeight: 900,
              letterSpacing: "-0.02em",
              color: JN.text,
              fontFamily: JN.fontSans,
              display: "flex",
              alignItems: "center",
              gap: 18,
            }}
          >
            <span>把 AI 编程工具，</span>
            <span
              style={{
                padding: "4px 22px 8px",
                borderRadius: 18,
                background: JN.primary,
                color: JN.onPrimary,
                boxShadow: "0 16px 48px rgba(61, 214, 140, 0.38)",
              }}
            >
              真正管在一处
            </span>
          </div>

          {/* 活体导览徽章条：双环扣 + 核心定位 + 眨眼打招呼的 Bot */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 16,
              opacity: pillsOpacity,
            }}
          >
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 12,
                padding: "9px 20px",
                borderRadius: 999,
                background: JN.surface,
                border: `1px solid ${JN.line}`,
              }}
            >
              <JoinLoopEmblem size={26} frame={frame} fps={fps} glow={false} />
              <span style={{ fontSize: 18, fontWeight: 700, color: JN.text }}>Join + Loop 统一入口</span>
            </div>

            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 12,
                padding: "7px 20px 7px 10px",
                borderRadius: 999,
                background: "#0B0E0D",
                border: "1px solid rgba(61, 214, 140, 0.4)",
                boxShadow: "0 10px 28px rgba(0,0,0,0.45)",
              }}
            >
              <PromoBot size={36} expr="happy" p5h={36} p7d={58} frame={frame} />
              <span style={{ fontSize: 18, fontWeight: 700, color: JN.primary }}>桌面灵动岛 × 本机模型路由</span>
            </div>
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  )
}
