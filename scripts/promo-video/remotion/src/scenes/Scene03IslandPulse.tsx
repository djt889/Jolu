import type React from "react"
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion"
import { PlatformBadge } from "../components/BrandKit"
import { ObsidianCapsule, PromoBot, type PromoBotExpr } from "../components/PromoBot"
import { SceneHeader, StageBackdrop } from "../components/StageChrome"
import { JN } from "../theme"

interface SceneProps {
  durationInFrames: number
}

/**
 * S03 · 双形态与实时脉搏（~15.1s）：
 * 1) 经典进度条卡片丝滑变形为 R2 黑曜石胶囊
 * 2) 特写双额度环（5h/7d）+ 5 态变色眼神光 + 右侧液体分离并发会话气泡
 * 3) 智能跟随活跃账号 + 最多 8 个分身阵列同时盯盘
 */
export const Scene03IslandPulse: React.FC<SceneProps> = () => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()

  // 0~135f: 经典卡片 -> 135~185f: 丝滑变形为黑曜石胶囊
  const morph = interpolate(frame, [120, 175], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  })

  // 液体分离气泡在 260f 鼓出
  const bubbleDetach = spring({
    frame: Math.max(0, frame - 265),
    fps,
    config: { damping: 13, stiffness: 140 },
  })

  // 5 态眼神光依次高亮（185f -> 520f）
  const eyeStates: { expr: PromoBotExpr; label: string; desc: string; color: string; glow: "idle" | "green" | "cyan" | "amber" | "red" }[] = [
    { expr: "idle", label: "白 · 待机", desc: "静默常驻", color: "#FFFFFF", glow: "idle" },
    { expr: "work", label: "绿 · 写入中", desc: "Token 跳动", color: JN.primary, glow: "green" },
    { expr: "relay", label: "青 · 转发中", desc: "经网关路由", color: JN.cyan, glow: "cyan" },
    { expr: "worry", label: "橙 · 预警", desc: "窗口 ≥ 80%", color: JN.warning, glow: "amber" },
    { expr: "error", label: "红 · 报错", desc: "连接需处理", color: JN.danger, glow: "red" },
  ]
  const activeStateIdx = Math.min(
    eyeStates.length - 1,
    Math.max(0, Math.floor(interpolate(frame, [190, 490], [0, 4.99], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }))),
  )
  const currentEye = eyeStates[activeStateIdx]

  // 右侧 8 个分身阵列（510f+ 依次弹出）
  const clones = [
    { id: "claude", name: "Claude · 主力 Pro", pct: 42, reset: "3h 28m", delta: "+48.2K", tone: JN.primary },
    { id: "codex", name: "Codex · Team", pct: 31, reset: "4h 12m", delta: "+32.6K", tone: JN.cyan },
    { id: "gemini", name: "Gemini · CLI", pct: 18, reset: "今日余 82%", delta: "+19.4K", tone: JN.info },
    { id: "deepseek", name: "DeepSeek · API", pct: 24, reset: "$18.40", delta: "+64.0K", tone: JN.primary },
    { id: "zcode", name: "ZCode · Coding", pct: 56, reset: "2h 05m", delta: "+27.1K", tone: JN.primary },
    { id: "qoder", name: "Qoder · 订阅", pct: 49, reset: "12d 重置", delta: "+14.8K", tone: JN.cyan },
    { id: "kimi", name: "Kimi · Moonshot", pct: 15, reset: "¥62.50", delta: "+11.2K", tone: JN.info },
    { id: "openrouter", name: "OpenRouter · 池", pct: 83, reset: "预警 83%", delta: "+91.5K", tone: JN.warning },
  ]

  const liveTokens = (48.2 + ((frame * 0.14) % 36)).toFixed(1)

  return (
    <AbsoluteFill>
      <StageBackdrop accent="emerald" />

      <SceneHeader
        badge="PART 01 · DESKTOP DYNAMIC ISLAND"
        title="桌面灵动岛"
        highlight="双形态与实时脉搏"
        subtitle="经典进度卡片与黑曜石硬件胶囊一键切换 · 智能跟随活跃账号 · 最多 8 个分身同屏盯盘"
      />

      {/* 左主舞台：经典形态 -> 黑曜石胶囊 + 双环与眼神光谱 */}
      <div
        style={{
          position: "absolute",
          left: 88,
          top: 242,
          width: 980,
          height: 680,
          borderRadius: 28,
          background: "rgba(21, 25, 23, 0.84)",
          border: `1px solid ${JN.line}`,
          boxShadow: "0 30px 80px rgba(0,0,0,0.5)",
          padding: "34px 40px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
        }}
      >
        {/* 形态切换滑块指示 */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div
            style={{
              display: "inline-flex",
              padding: 5,
              borderRadius: 999,
              background: "#0B0E0D",
              border: `1px solid ${JN.line}`,
              gap: 6,
            }}
          >
            <span
              style={{
                padding: "7px 18px",
                borderRadius: 999,
                fontSize: 15,
                fontWeight: 700,
                background: morph < 0.5 ? JN.primary : "transparent",
                color: morph < 0.5 ? JN.onPrimary : JN.text2,
              }}
            >
              经典进度条卡片
            </span>
            <span
              style={{
                padding: "7px 18px",
                borderRadius: 999,
                fontSize: 15,
                fontWeight: 700,
                background: morph >= 0.5 ? JN.primary : "transparent",
                color: morph >= 0.5 ? JN.onPrimary : JN.text2,
              }}
            >
              R2 黑曜石胶囊
            </span>
          </div>

          <span
            style={{
              padding: "6px 14px",
              borderRadius: 999,
              background: JN.primarySoft,
              color: JN.primary,
              fontSize: 14,
              fontWeight: 700,
            }}
          >
            ⚡ 智能跟随当前活跃账号
          </span>
        </div>

        {/* 中央形态演示舞台 */}
        <div
          style={{
            position: "relative",
            height: 250,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {/* 形态 A：经典卡片 */}
          {morph < 0.98 && (
            <div
              style={{
                position: "absolute",
                width: 540,
                padding: "22px 26px",
                borderRadius: 22,
                background: "#111614",
                border: "1px solid rgba(255,255,255,0.12)",
                boxShadow: "0 24px 60px rgba(0,0,0,0.65)",
                opacity: 1 - morph,
                transform: `scale(${1 - morph * 0.16})`,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
                <PlatformBadge id="claude" size={30} />
                <b style={{ fontSize: 20, color: JN.text }}>Claude · 主力订阅</b>
                <span style={{ marginLeft: "auto", fontFamily: JN.fontMono, fontSize: 16, color: JN.primary, fontWeight: 700 }}>
                  +{liveTokens}K Token
                </span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, color: JN.text2, marginBottom: 6 }}>
                    <span>5 小时窗口 · 3h 28m 后重置</span>
                    <b style={{ color: JN.text }}>42%</b>
                  </div>
                  <div style={{ height: 8, borderRadius: 4, background: JN.track }}>
                    <div style={{ width: "42%", height: "100%", borderRadius: 4, background: JN.cyan }} />
                  </div>
                </div>
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, color: JN.text2, marginBottom: 6 }}>
                    <span>7 天周额度 · 4d 11h 后重置</span>
                    <b style={{ color: JN.text }}>63%</b>
                  </div>
                  <div style={{ height: 8, borderRadius: 4, background: JN.track }}>
                    <div style={{ width: "63%", height: "100%", borderRadius: 4, background: JN.primary }} />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 形态 B：R2 黑曜石胶囊 + 液体分离并发气泡 */}
          {morph > 0.02 && (
            <div
              style={{
                opacity: morph,
                transform: `scale(${0.84 + 0.42 * morph})`,
              }}
            >
              <ObsidianCapsule
                scale={1}
                expr={currentEye.expr}
                p5h={currentEye.expr === "worry" ? 84 : 42}
                p7d={63}
                frame={frame}
                title="Claude · 主力订阅"
                subtitle="5h 42% · 3h 28m 重置"
                rightMetric={`+${liveTokens}K`}
                sessionBubbleCount={3}
                bubbleDetachProgress={bubbleDetach}
                glowTone={currentEye.glow}
              />
            </div>
          )}
        </div>

        {/* 底部：双环图例 + 5 态变色眼神光条 */}
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 14, color: JN.text2 }}>
            <span>内环：5 小时窗口额度 · 外环：7 天周窗口额度</span>
            <span style={{ fontFamily: JN.fontMono, color: JN.primaryInk }}>状态驱动眼神光（不随机出现）</span>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 10 }}>
            {eyeStates.map((st, idx) => {
              const active = morph > 0.6 && idx === activeStateIdx
              return (
                <div
                  key={st.label}
                  style={{
                    padding: "12px 12px",
                    borderRadius: 16,
                    background: active ? "rgba(255,255,255,0.07)" : "#0E1210",
                    border: `1.5px solid ${active ? st.color : "rgba(255,255,255,0.06)"}`,
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    boxShadow: active ? `0 0 22px ${st.color}33` : undefined,
                  }}
                >
                  <PromoBot size={36} expr={st.expr} p5h={st.expr === "worry" ? 85 : 42} p7d={60} frame={frame} />
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 700, color: JN.text }}>{st.label}</div>
                    <div style={{ fontSize: 12, color: JN.text2 }}>{st.desc}</div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* 右侧舞台：最多 8 个多账号分身阵列 */}
      <div
        style={{
          position: "absolute",
          right: 88,
          top: 242,
          width: 720,
          height: 680,
          borderRadius: 28,
          background: "rgba(21, 25, 23, 0.84)",
          border: `1px solid ${JN.line}`,
          padding: "30px 32px",
          display: "flex",
          flexDirection: "column",
          gap: 18,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div>
            <div style={{ fontSize: 24, fontWeight: 800, color: JN.text }}>多账号分身阵列</div>
            <div style={{ fontSize: 15, color: JN.text2, marginTop: 4 }}>独立悬浮定位 · 最多同时开出 8 个分身盯盘</div>
          </div>
          <span
            style={{
              padding: "6px 14px",
              borderRadius: 999,
              background: JN.cyanSoft,
              color: JN.cyan,
              fontFamily: JN.fontMono,
              fontSize: 15,
              fontWeight: 800,
            }}
          >
            8 / 8 CLONES
          </span>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, flex: 1 }}>
          {clones.map((clone, idx) => {
            const appear = spring({
              frame: Math.max(0, frame - (430 + idx * 14)),
              fps,
              config: { damping: 14, stiffness: 170 },
            })
            const preGlow = frame < 430 ? 0.38 : 1
            const s = frame < 430 ? 0.96 : 0.85 + 0.15 * appear
            return (
              <div
                key={clone.id}
                style={{
                  padding: "16px 18px",
                  borderRadius: 20,
                  background: "#0B0E0D",
                  border: `1px solid ${idx < 2 && frame >= 430 ? "rgba(61,214,140,0.4)" : "rgba(255,255,255,0.08)"}`,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  opacity: frame < 430 ? preGlow : Math.min(1, appear * 1.2 + 0.25),
                  transform: `scale(${s})`,
                  boxShadow: "inset 0 1px 0 rgba(255,255,255,0.08), 0 10px 24px rgba(0,0,0,0.4)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <PlatformBadge id={clone.id} size={28} />
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontSize: 15, fontWeight: 700, color: JN.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {clone.name}
                    </div>
                    <div style={{ fontSize: 12.5, color: JN.text3, fontFamily: JN.fontMono }}>{clone.reset}</div>
                  </div>
                  <span style={{ fontFamily: JN.fontMono, fontSize: 13.5, fontWeight: 700, color: clone.tone }}>
                    {clone.delta}
                  </span>
                </div>

                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, color: JN.text2, marginBottom: 6 }}>
                    <span>已用额度</span>
                    <b style={{ fontFamily: JN.fontMono, color: JN.text }}>{clone.pct}%</b>
                  </div>
                  <div style={{ height: 6, borderRadius: 3, background: JN.track }}>
                    <div
                      style={{
                        width: `${clone.pct}%`,
                        height: "100%",
                        borderRadius: 3,
                        background: clone.tone,
                      }}
                    />
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </AbsoluteFill>
  )
}
