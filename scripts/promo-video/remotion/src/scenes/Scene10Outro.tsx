import type React from "react"
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion"
import { JoinLoopEmblem, WordmarkLogo } from "../components/BrandKit"
import { ObsidianCapsule } from "../components/PromoBot"
import { DemoCursor, StageBackdrop } from "../components/StageChrome"
import { JN } from "../theme"

interface SceneProps {
  durationInFrames: number
}

/**
 * S10 · 收尾 CTA（~8.1s）：
 * 居中收束：Jolu 图标 + 字标 + 导览灵动岛 + Slogan + 底部「本地优先 · 开源免费 · GitHub 搜索 Jolu」
 */
export const Scene10Outro: React.FC<SceneProps> = () => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()

  const heroPop = spring({ frame, fps, config: { damping: 14, stiffness: 150 } })
  const wordDraw = interpolate(frame, [10, 52], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
  const ctaPop = spring({ frame: Math.max(0, frame - 42), fps, config: { damping: 14, stiffness: 170 } })

  const clickFrame = 155
  const isClicking = frame >= clickFrame && frame <= clickFrame + 14
  const cursorX = interpolate(frame, [85, clickFrame], [1340, 815], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  })
  const cursorY = interpolate(frame, [85, clickFrame], [920, 706], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  })

  return (
    <AbsoluteFill>
      <StageBackdrop accent="emerald" showDemoWatermark={false} />

      <AbsoluteFill
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 30,
        }}
      >
        {/* 顶部陪伴胶囊：眨眼挥手告别 */}
        <div style={{ transform: `scale(${heroPop})` }}>
          <ObsidianCapsule
            scale={1.06}
            expr="happy"
            prop="confetti"
            p5h={28}
            p7d={46}
            frame={frame}
            title="Jolu · 桌面小搭档"
            subtitle="127.0.0.1:12731 · 全天候就绪"
            rightMetric="READY"
            glowTone="green"
          />
        </div>

        {/* 中心品牌图标 + 描线字标 + 双环扣 */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 28,
            transform: `scale(${0.88 + 0.12 * heroPop})`,
          }}
        >
          <div
            style={{
              width: 118,
              height: 118,
              borderRadius: 30,
              boxShadow: "0 20px 60px rgba(61, 214, 140, 0.35)",
              overflow: "hidden",
            }}
          >
            <Img
              src={staticFile("brand/jolu-desktop-icon.png")}
              style={{ width: "100%", height: "100%", objectFit: "contain" }}
            />
          </div>

          <WordmarkLogo width={218} height={88} drawProgress={wordDraw} gradient idSuffix="outro" />

          <JoinLoopEmblem size={68} frame={frame} fps={fps} />
        </div>

        {/* Slogan */}
        <div
          style={{
            fontSize: 52,
            fontWeight: 900,
            color: JN.text,
            letterSpacing: "-0.02em",
            textAlign: "center",
          }}
        >
          把你的 AI 编程工具，<span style={{ color: JN.primary }}>真正管在一处</span>
        </div>

        {/* CTA 按钮组 */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 20,
            marginTop: 8,
            opacity: ctaPop,
            transform: `translateY(${(1 - ctaPop) * 24}px)`,
          }}
        >
          <div
            style={{
              padding: "18px 38px",
              borderRadius: 999,
              background: JN.primary,
              color: JN.onPrimary,
              fontSize: 25,
              fontWeight: 900,
              boxShadow: "0 18px 52px rgba(61, 214, 140, 0.45)",
              transform: `scale(${isClicking ? 0.95 : 1})`,
              display: "flex",
              alignItems: "center",
              gap: 12,
            }}
          >
            <span>GitHub 搜索 Jolu</span>
            <span>→</span>
          </div>

          <div
            style={{
              padding: "18px 30px",
              borderRadius: 999,
              background: JN.surface,
              border: `1px solid ${JN.line}`,
              color: JN.text,
              fontSize: 22,
              fontWeight: 700,
            }}
          >
            Windows 桌面原生 · Tauri 2 + Rust
          </div>
        </div>

        {/* 底部价值锚点 */}
        <div
          style={{
            marginTop: 18,
            fontFamily: JN.fontMono,
            fontSize: 18,
            letterSpacing: "0.08em",
            color: JN.text2,
          }}
        >
          本地优先 · 开箱即用 · 开源免费 · GitHub 搜索 Jolu
        </div>
      </AbsoluteFill>

      {frame >= 85 && (
        <DemoCursor
          x={cursorX}
          y={cursorY}
          clicking={isClicking}
          rippleProgress={frame >= clickFrame ? (frame - clickFrame) / 20 : 0}
        />
      )}
    </AbsoluteFill>
  )
}
