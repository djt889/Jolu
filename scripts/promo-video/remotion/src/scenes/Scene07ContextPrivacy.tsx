import type React from "react"
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion"
import { SceneHeader, StageBackdrop } from "../components/StageChrome"
import { JN } from "../theme"

interface SceneProps {
  durationInFrames: number
}

const CONTEXT_SEGMENTS = [
  { label: "系统提示词", tokens: "10.1K", pct: 6.0, color: "#7C8681" },
  { label: "工具定义", tokens: "30.3K", pct: 18.0, color: "#5AC8FA" },
  { label: "Skills", tokens: "11.8K", pct: 7.0, color: "#A882FF" },
  { label: "记忆", tokens: "5.1K", pct: 3.0, color: "#F472B6" },
  { label: "文件", tokens: "37.0K", pct: 22.0, color: "#F5B83D" },
  { label: "工具结果", tokens: "26.9K", pct: 16.0, color: "#22D3EE" },
  { label: "对话", tokens: "47.2K", pct: 28.0, color: "#3DD68C" },
]

/**
 * S07 · 上下文透明拆解 + 本机隐私脱敏（~15.6s）：
 * 前半重点：会话观察分类堆叠条逐段展开 + 缓存命中 71.9%
 * 后半重点：隐私脱敏护盾动画（sk-proj-... 与邮箱离机前同格式替换，回复原样还原，映射仅在内存绝不落盘）
 */
export const Scene07ContextPrivacy: React.FC<SceneProps> = () => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()

  const privacyFocus = frame >= 430
  const shieldProgress = interpolate(frame, [450, 620], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  })
  const restoreProgress = interpolate(frame, [650, 780], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  })

  return (
    <AbsoluteFill>
      <StageBackdrop accent="emerald" />

      <SceneHeader
        badge="PART 02 · CONTEXT OBSERVABILITY & IN-MEMORY PRIVACY MASKING"
        title="上下文逐项拆解"
        highlight="离机自动隐私脱敏"
        subtitle="每次请求 Token 去向与缓存命中率一目了然 · 敏感密钥与个人信息本机内存级同格式替换还原"
      />

      {/* 左半舞台：会话观察 · 分类堆叠条（对齐 gateway-session-dark.png） */}
      <div
        style={{
          position: "absolute",
          left: 88,
          top: 238,
          width: 850,
          height: 678,
          borderRadius: 28,
          background: "rgba(21, 25, 23, 0.9)",
          border: `1.5px solid ${!privacyFocus ? JN.primary : JN.line}`,
          boxShadow: !privacyFocus ? "0 28px 70px rgba(0,0,0,0.6), 0 0 32px rgba(61,214,140,0.16)" : undefined,
          padding: "28px 32px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
        }}
      >
        {/* 顶栏指标：上下文占用 + 提示词缓存命中 71.9% */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
          <div style={{ padding: "18px 20px", borderRadius: 20, background: "#0B0E0D", border: `1px solid ${JN.line}` }}>
            <div style={{ fontSize: 13.5, color: JN.text2, fontWeight: 600 }}>上下文占用 · 上游实测</div>
            <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginTop: 8 }}>
              <span style={{ fontFamily: JN.fontMono, fontSize: 30, fontWeight: 800, color: JN.danger }}>
                168.4K <small style={{ fontSize: 17, color: JN.text2 }}>/ 200K</small>
              </span>
              <span style={{ fontFamily: JN.fontMono, fontSize: 15, color: JN.text2 }}>84.2%</span>
            </div>
            <div style={{ height: 8, borderRadius: 4, background: JN.track, marginTop: 12 }}>
              <div
                style={{
                  width: `${interpolate(frame, [15, 95], [0, 84.2], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })}%`,
                  height: "100%",
                  borderRadius: 4,
                  background: JN.danger,
                }}
              />
            </div>
          </div>

          <div style={{ padding: "18px 20px", borderRadius: 20, background: "#0B0E0D", border: "1px solid rgba(61,214,140,0.38)" }}>
            <div style={{ fontSize: 13.5, color: JN.primary, fontWeight: 700 }}>提示词缓存命中</div>
            <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginTop: 8 }}>
              <span style={{ fontFamily: JN.fontMono, fontSize: 30, fontWeight: 800, color: JN.text }}>121.0K</span>
              <span style={{ fontFamily: JN.fontMono, fontSize: 18, fontWeight: 800, color: JN.primary }}>71.9%</span>
            </div>
            <div style={{ height: 8, borderRadius: 4, background: JN.track, marginTop: 12 }}>
              <div
                style={{
                  width: `${interpolate(frame, [25, 110], [0, 71.9], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })}%`,
                  height: "100%",
                  borderRadius: 4,
                  background: JN.primary,
                }}
              />
            </div>
          </div>
        </div>

        {/* 7 段彩色分类堆叠条逐段生长 */}
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
            <span style={{ fontSize: 18, fontWeight: 800, color: JN.text }}>上下文组成 · 分类堆叠条</span>
            <span style={{ fontSize: 13.5, color: JN.text2 }}>仅计入具备本次来源证据的 Skills / 记忆 / 文件</span>
          </div>

          <div
            style={{
              height: 46,
              borderRadius: 12,
              background: "#0B0E0D",
              padding: 4,
              display: "flex",
              gap: 4,
              overflow: "hidden",
            }}
          >
            {CONTEXT_SEGMENTS.map((seg, idx) => {
              const grow = spring({
                frame: Math.max(0, frame - (48 + idx * 18)),
                fps,
                config: { damping: 15, stiffness: 140 },
              })
              return (
                <div
                  key={seg.label}
                  style={{
                    width: `${seg.pct * grow}%`,
                    height: "100%",
                    borderRadius: 8,
                    background: seg.color,
                  }}
                />
              )
            })}
          </div>

          {/* 图例网格 */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10, marginTop: 16 }}>
            {CONTEXT_SEGMENTS.map((seg) => (
              <div
                key={seg.label}
                style={{
                  padding: "10px 12px",
                  borderRadius: 12,
                  background: "#0B0E0D",
                  border: "1px solid rgba(255,255,255,0.06)",
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <span style={{ width: 10, height: 10, borderRadius: 3, background: seg.color, flexShrink: 0 }} />
                <span style={{ fontSize: 13.5, color: JN.text2 }}>{seg.label}</span>
                <b style={{ marginLeft: "auto", fontFamily: JN.fontMono, fontSize: 13.5, color: JN.text }}>
                  {seg.tokens}
                </b>
              </div>
            ))}
          </div>
        </div>

        {/* 明细来源证据预览 */}
        <div
          style={{
            padding: "14px 18px",
            borderRadius: 16,
            background: "#0B0E0D",
            border: `1px solid ${JN.line}`,
            display: "flex",
            flexDirection: "column",
            gap: 8,
            fontFamily: JN.fontMono,
            fontSize: 13.5,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", color: JN.text }}>
            <span>▸ Read · src/gateway/server.rs（文件来源证据已识别）</span>
            <span style={{ color: JN.warning }}>20.2K · 12.0%</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", color: JN.text2 }}>
            <span>▸ Skill · rust-architecture-guard（本次按需加载）</span>
            <span style={{ color: "#A882FF" }}>11.8K · 7.0%</span>
          </div>
        </div>
      </div>

      {/* 右半舞台：本机隐私脱敏护盾动画（对齐 panel-privacy.png） */}
      <div
        style={{
          position: "absolute",
          right: 88,
          top: 238,
          width: 866,
          height: 678,
          borderRadius: 28,
          background: "rgba(21, 25, 23, 0.9)",
          border: `1.5px solid ${privacyFocus ? JN.primary : JN.line}`,
          boxShadow: privacyFocus ? "0 28px 70px rgba(0,0,0,0.65), 0 0 38px rgba(61,214,140,0.2)" : undefined,
          padding: "28px 32px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div>
            <div style={{ fontSize: 23, fontWeight: 800, color: JN.text }}>本机隐私脱敏护盾</div>
            <div style={{ fontSize: 14.5, color: JN.text2, marginTop: 4 }}>
              保留密钥前缀与长度格式（避免校验报错） · 回复到达毫秒级无损还原
            </div>
          </div>
          <span
            style={{
              padding: "6px 14px",
              borderRadius: 999,
              background: JN.primary,
              color: JN.onPrimary,
              fontSize: 13.5,
              fontWeight: 800,
            }}
          >
            🛡 已生效 · 仅驻留内存
          </span>
        </div>

        {/* 三步流转卡片：本机明文 -> 离机同格式假值 -> 回复还原 */}
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {/* Step 1: 原始请求（本机内） */}
          <div
            style={{
              padding: "18px 22px",
              borderRadius: 18,
              background: "#0B0E0D",
              border: "1px solid rgba(255, 107, 111, 0.38)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: JN.danger, fontWeight: 700, marginBottom: 8 }}>
              <span>① 工具发出的原始提示词（仅在本机回环内）</span>
              <span>敏感明文检测</span>
            </div>
            <div style={{ fontFamily: JN.fontMono, fontSize: 15.5, color: JN.text, lineHeight: 1.65 }}>
              <div>
                OPENAI_API_KEY = <span style={{ color: JN.danger, fontWeight: 700 }}>sk-proj-9K8mRealSecret77xQ2p</span>
              </div>
              <div>
                contact_email = <span style={{ color: JN.danger, fontWeight: 700 }}>ops-team@acme-corp.example</span>
              </div>
            </div>
          </div>

          {/* Step 2: 经 Jolu 护盾发往云端厂商 */}
          <div
            style={{
              padding: "18px 22px",
              borderRadius: 18,
              background: "rgba(22, 52, 35, 0.45)",
              border: `1.5px solid ${JN.primary}`,
              transform: `scale(${0.97 + 0.03 * shieldProgress})`,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: JN.primary, fontWeight: 800, marginBottom: 8 }}>
              <span>② 离开本机发往外部模型厂商（同前缀、同长度假值替换）</span>
              <span>✓ 云端零真值暴露</span>
            </div>
            <div style={{ fontFamily: JN.fontMono, fontSize: 15.5, color: JN.text, lineHeight: 1.65 }}>
              <div>
                OPENAI_API_KEY ={" "}
                <span style={{ color: JN.primary, fontWeight: 800 }}>
                  {shieldProgress > 0.35 ? "sk-proj-0A0aMaskToken000zX9k" : "sk-proj-9K8mRealSecret77xQ2p"}
                </span>
              </div>
              <div>
                contact_email ={" "}
                <span style={{ color: JN.primary, fontWeight: 800 }}>
                  {shieldProgress > 0.35 ? "masked_01@redacted.invalid" : "ops-team@acme-corp.example"}
                </span>
              </div>
            </div>
          </div>

          {/* Step 3: 收到模型回复原样还原 */}
          <div
            style={{
              padding: "18px 22px",
              borderRadius: 18,
              background: "#0B0E0D",
              border: `1px solid ${restoreProgress > 0.2 ? JN.cyan : JN.line}`,
              opacity: 0.45 + 0.55 * restoreProgress,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: JN.cyan, fontWeight: 700, marginBottom: 8 }}>
              <span>③ 模型流式回复回到本机 → 自动还原真实值写入代码</span>
              <span>开发零感知</span>
            </div>
            <div style={{ fontFamily: JN.fontMono, fontSize: 15, color: JN.text2 }}>
              ✓ 已在内存映射表还原 2 处占位符 · 引擎异常时 503 拒发防漏
            </div>
          </div>
        </div>

        {/* 底部安全承诺横幅 */}
        <div
          style={{
            padding: "14px 20px",
            borderRadius: 16,
            background: "#0B0E0D",
            border: "1px solid rgba(61,214,140,0.35)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontSize: 15,
            fontWeight: 700,
            color: JN.primaryInk,
          }}
        >
          <span>🔒 替换映射表仅驻留进程内存，绝不写入磁盘或日志</span>
          <span style={{ fontFamily: JN.fontMono, fontSize: 13, color: JN.text2 }}>API Key · PEM · JWT · 邮箱 · 手机号</span>
        </div>
      </div>
    </AbsoluteFill>
  )
}
