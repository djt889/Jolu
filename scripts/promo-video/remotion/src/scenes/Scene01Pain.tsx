import type React from "react"
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion"
import { JN } from "../theme"

interface SceneProps {
  durationInFrames: number
}

/**
 * S01 · 痛点直击：
 * 纯黑舞台依次弹入三张轻震卡片（429 Quota exceeded / 多个额度网页标签 / 重复的 Key 与 MCP 配置文件）
 * → 尾段干脆收束成中心绿色光点。
 */
export const Scene01Pain: React.FC<SceneProps> = ({ durationInFrames }) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()

  const collapseStart = durationInFrames - 46
  const collapse = interpolate(frame, [collapseStart, durationInFrames - 10], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  })

  const cards = [
    {
      delay: 14,
      x: 150,
      y: 230,
      rot: -2.4,
      accent: JN.danger,
      tag: "HTTP 429 · RATE_LIMIT_ERROR",
      title: "Quota exceeded · 任务被迫中断",
      lines: [
        "✗ claude-code: 5h window exhausted (100%)",
        "✗ codex: Too Many Requests — retry after 2h 14m",
        "⚠ 重构跑了一半停在 14/18 步，上下文悬空",
      ],
    },
    {
      delay: 92,
      x: 690,
      y: 175,
      rot: 1.8,
      accent: JN.warning,
      tag: "6 BROWSER TABS OPEN",
      title: "切来切去查额度、切账号",
      lines: [
        "🌐 console.anthropic.com/settings/billing",
        "🌐 platform.openai.com/usage  ·  openrouter.ai",
        "🌐 zcode / deepseek / qoder 后台轮流刷新…",
      ],
    },
    {
      delay: 174,
      x: 1210,
      y: 255,
      rot: -1.6,
      accent: JN.info,
      tag: "DUPLICATED CONFIGS",
      title: "重复改 Key 与 MCP 配置文件",
      lines: [
        "~/.claude/settings.json   → ANTHROPIC_AUTH_TOKEN",
        "~/.codex/config.toml      → model_provider / base_url",
        "8 个工具各自维护一份 MCP 与 Skills 目录",
      ],
    },
  ]

  const orbScale = interpolate(frame, [collapseStart + 14, durationInFrames - 6], [0, 1.25], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.back(1.8)),
  })

  return (
    <AbsoluteFill style={{ backgroundColor: "#050706", overflow: "hidden" }}>
      {/* 压抑红橙暗光 → 收束时转为翠绿光晕 */}
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "50%",
          width: 1200,
          height: 760,
          transform: "translate(-50%, -50%)",
          borderRadius: "50%",
          background:
            collapse < 0.5
              ? "radial-gradient(circle, rgba(255, 107, 111, 0.14) 0%, transparent 66%)"
              : "radial-gradient(circle, rgba(61, 214, 140, 0.32) 0%, transparent 62%)",
          filter: "blur(32px)",
        }}
      />

      {/* 顶部痛点小标题 */}
      <div
        style={{
          position: "absolute",
          top: 76,
          left: 0,
          right: 0,
          textAlign: "center",
          opacity: (1 - collapse) * interpolate(frame, [6, 22], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
        }}
      >
        <span
          style={{
            display: "inline-block",
            padding: "7px 20px",
            borderRadius: 999,
            background: "rgba(255, 107, 111, 0.12)",
            border: "1px solid rgba(255, 107, 111, 0.35)",
            color: JN.danger,
            fontFamily: JN.fontMono,
            fontSize: 15,
            fontWeight: 700,
            letterSpacing: "0.06em",
          }}
        >
          MULTI-AGENT FRAGMENTATION · 琐事比写代码还多
        </span>
      </div>

      {/* 三张轻震痛点卡 */}
      {cards.map((card, idx) => {
        const localF = frame - card.delay
        if (localF < 0) return null
        const pop = spring({ frame: localF, fps, config: { damping: 12, stiffness: 190 } })
        const shakeDecay = Math.exp(-localF * 0.06)
        const shakeX = Math.sin(localF * 1.45) * 9 * shakeDecay
        const shakeY = Math.cos(localF * 1.9) * 4 * shakeDecay

        const targetX = 960 - 285
        const targetY = 540 - 165
        const curX = interpolate(collapse, [0, 1], [card.x + shakeX, targetX])
        const curY = interpolate(collapse, [0, 1], [card.y + shakeY, targetY])
        const curScale = pop * interpolate(collapse, [0, 1], [1, 0.06])
        const curRot = interpolate(collapse, [0, 1], [card.rot, idx * 28])

        return (
          <div
            key={idx}
            style={{
              position: "absolute",
              left: curX,
              top: curY,
              width: 560,
              padding: "28px 30px",
              borderRadius: 24,
              background: "rgba(20, 24, 22, 0.96)",
              border: `1.5px solid ${card.accent}66`,
              boxShadow: `0 32px 80px rgba(0,0,0,0.78), 0 0 38px ${card.accent}22`,
              transform: `scale(${curScale}) rotate(${curRot}deg)`,
              opacity: 1 - collapse * 0.92,
              fontFamily: JN.fontSans,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
              <span
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: "50%",
                  background: card.accent,
                  boxShadow: `0 0 12px ${card.accent}`,
                }}
              />
              <span style={{ fontFamily: JN.fontMono, fontSize: 13.5, fontWeight: 700, color: card.accent }}>
                {card.tag}
              </span>
            </div>

            <div style={{ fontSize: 28, fontWeight: 800, color: JN.text, marginBottom: 18 }}>{card.title}</div>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 11,
                padding: "16px 18px",
                borderRadius: 16,
                background: "#0B0E0D",
                border: "1px solid rgba(255,255,255,0.06)",
                fontFamily: JN.fontMono,
                fontSize: 15,
                color: JN.text2,
              }}
            >
              {card.lines.map((ln, i) => (
                <div key={i} style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {ln}
                </div>
              ))}
            </div>
          </div>
        )
      })}

      {/* 底部痛点关键词横条 */}
      <div
        style={{
          position: "absolute",
          bottom: 148,
          left: 0,
          right: 0,
          display: "flex",
          justifyContent: "center",
          gap: 18,
          opacity: (1 - collapse * 1.4) * interpolate(frame, [210, 232], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
        }}
      >
        {["查额度切网页", "手动换号改配置", "8 处同步 MCP", "半夜断流白跑"].map((t, i) => (
          <span
            key={i}
            style={{
              padding: "10px 22px",
              borderRadius: 999,
              background: "rgba(255,255,255,0.04)",
              border: "1px solid rgba(255,255,255,0.09)",
              color: JN.text2,
              fontSize: 19,
              fontWeight: 600,
            }}
          >
            {t}
          </span>
        ))}
      </div>

      {/* 干脆收束的中心翠绿奇点光球 */}
      {collapse > 0.2 && (
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            width: 34,
            height: 34,
            marginLeft: -17,
            marginTop: -17,
            borderRadius: "50%",
            background: "#E8FFF3",
            boxShadow: `0 0 0 12px rgba(61, 214, 140, 0.35), 0 0 90px 28px ${JN.primary}`,
            transform: `scale(${orbScale})`,
          }}
        />
      )}
    </AbsoluteFill>
  )
}
