import type React from "react"
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion"
import { PlatformBadge } from "../components/BrandKit"
import { PromoBot } from "../components/PromoBot"
import { SceneHeader, StageBackdrop } from "../components/StageChrome"
import { JN } from "../theme"

interface SceneProps {
  durationInFrames: number
}

/**
 * S08 · 额度用完自动等待续跑（~8.3s）：
 * 5h 额度撞到 100% → 切换琥珀色「等待额度 · 已保留进度」→ 时钟拨到 18:30
 * → 复查 Skills 与周额度通过 → 在原会话 snap-claude-1 继续跑完亮绿。
 */
export const Scene08Automation: React.FC<SceneProps> = () => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()

  // 0~125f: 撞 100% 切换琥珀等待
  // 125~275f: 时钟从 16:48 快速推进到 18:30
  // 275f+: 额度重置，复查 Skills 通过，原会话亮绿续跑完成
  const resumed = frame >= 280
  const clockMinutes = Math.round(
    interpolate(frame, [95, 265], [16 * 60 + 48, 18 * 60 + 30], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.cubic),
    }),
  )
  const hh = String(Math.floor(clockMinutes / 60)).padStart(2, "0")
  const mm = String(clockMinutes % 60).padStart(2, "0")

  const resumePop = spring({
    frame: Math.max(0, frame - 280),
    fps,
    config: { damping: 14, stiffness: 170 },
  })

  return (
    <AbsoluteFill>
      <StageBackdrop accent={resumed ? "emerald" : "amber"} />

      <SceneHeader
        badge="PART 03 · QUOTA-AWARE AUTOMATION RESUME"
        title="自动化长任务"
        highlight="跑一半没额度也不白跑"
        subtitle="保留全部已改文件 · 静等窗口重置复查 Skills 后，从原会话无缝续跑"
      />

      {/* 主任务仪表板（对齐 automation-wait.png） */}
      <div
        style={{
          position: "absolute",
          left: 88,
          right: 88,
          top: 242,
          height: 668,
          display: "grid",
          gridTemplateColumns: "1.15fr 0.85fr",
          gap: 24,
        }}
      >
        {/* 左卡：状态与时钟倒计时 -> 原会话续跑 */}
        <div
          style={{
            borderRadius: 28,
            background: "rgba(21, 25, 23, 0.92)",
            border: `1.5px solid ${resumed ? JN.primary : JN.warning}`,
            boxShadow: resumed
              ? "0 28px 70px rgba(0,0,0,0.6), 0 0 38px rgba(61,214,140,0.2)"
              : "0 28px 70px rgba(0,0,0,0.6), 0 0 38px rgba(245,184,61,0.18)",
            padding: "32px 36px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <PromoBot
                size={56}
                expr={resumed ? "happy" : "wait"}
                p5h={resumed ? 8 : 100}
                p7d={58}
                frame={frame}
              />
              <div>
                <div style={{ fontSize: 26, fontWeight: 800, color: JN.text }}>任务 #AT-024 · 重构鉴权与单测</div>
                <div style={{ fontSize: 15, color: JN.text2, marginTop: 4 }}>
                  Claude Code · 原会话 <span style={{ fontFamily: JN.fontMono, color: JN.cyan }}>snap-claude-1</span>
                </div>
              </div>
            </div>

            <span
              style={{
                padding: "8px 18px",
                borderRadius: 999,
                background: resumed ? JN.primary : JN.warningSoft,
                color: resumed ? JN.onPrimary : JN.warning,
                fontSize: 15,
                fontWeight: 800,
              }}
            >
              {resumed ? "✓ 已自动续跑完成" : "⏳ 等待额度 · 已保留进度"}
            </span>
          </div>

          {/* 大号重置时钟面板 */}
          <div
            style={{
              padding: "26px 30px",
              borderRadius: 22,
              background: "#0B0E0D",
              border: `1px solid ${JN.line}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div>
              <div style={{ fontSize: 15, color: JN.text2 }}>
                {resumed ? "18:30 窗口已重置 · 前置复查全部通过" : "预计恢复时刻 · 到达后复查 5h 与周额度"}
              </div>
              <div
                style={{
                  fontFamily: JN.fontMono,
                  fontSize: 68,
                  fontWeight: 900,
                  color: resumed ? JN.primary : JN.warning,
                  letterSpacing: "-0.02em",
                  marginTop: 4,
                }}
              >
                今天 {hh}:{mm}
              </div>
            </div>

            <div style={{ textAlign: "right", display: "flex", flexDirection: "column", gap: 10 }}>
              <span style={{ fontFamily: JN.fontMono, fontSize: 15, color: resumed ? JN.primary : JN.warning }}>
                5h 窗口：{resumed ? "100% → 8%（已重置）" : "100% · 当前阻塞"}
              </span>
              <span style={{ fontFamily: JN.fontMono, fontSize: 15, color: JN.primaryInk }}>
                周额度：58% · 可用 ✓
              </span>
              <span style={{ fontFamily: JN.fontMono, fontSize: 14, color: JN.text2 }}>
                全局 + 项目 Skills 复查：一致 ✓
              </span>
            </div>
          </div>

          {/* 底部进度条与保留提示 */}
          <div
            style={{
              padding: "18px 22px",
              borderRadius: 18,
              background: resumed ? JN.primarySoft : "rgba(58, 44, 18, 0.45)",
              border: `1px solid ${resumed ? "rgba(61,214,140,0.4)" : "rgba(245,184,61,0.38)"}`,
              fontSize: 16,
              fontWeight: 700,
              color: resumed ? JN.primaryInk : "#FFE7B3",
              transform: resumed ? `scale(${0.97 + 0.03 * resumePop})` : undefined,
            }}
          >
            {resumed
              ? "✓ 已携带原上下文从第 15/18 步继续执行并通过全部 cargo test / typecheck"
              : "ℹ 已完整保留工作区 6 个文件修改，无需从头重跑、不浪费一分 Token"}
          </div>
        </div>

        {/* 右卡：执行流水步骤 */}
        <div
          style={{
            borderRadius: 28,
            background: "rgba(21, 25, 23, 0.88)",
            border: `1px solid ${JN.line}`,
            padding: "30px 32px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <PlatformBadge id="claude" size={30} />
            <span style={{ fontSize: 21, fontWeight: 800, color: JN.text }}>原会话续跑时间轴</span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 16, fontFamily: JN.fontMono, fontSize: 15 }}>
            {[
              { time: "16:42", text: "✓ 完成前 14 步模块拆分与接口迁移", color: JN.primary, show: true },
              { time: "16:48", text: "⚠ 5h 窗口达 100%，挂起任务并锁定会话快照", color: JN.warning, show: frame >= 24 },
              { time: "18:30", text: "↻ 额度恢复，校验当前登录账号与启用 Skills", color: JN.cyan, show: frame >= 255 },
              { time: "18:31", text: "✓ 自动 --resume 原会话续跑，单测全绿收工！", color: JN.primary, show: resumed },
            ].map((step, i) => (
              <div
                key={i}
                style={{
                  padding: "18px 20px",
                  borderRadius: 18,
                  background: "#0B0E0D",
                  border: `1px solid ${step.show ? `${step.color}66` : JN.line}`,
                  opacity: step.show ? 1 : 0.25,
                }}
              >
                <div style={{ fontSize: 13, color: JN.text3, marginBottom: 6 }}>{step.time}</div>
                <div style={{ color: step.color, fontWeight: 700 }}>{step.text}</div>
              </div>
            ))}
          </div>

          <div style={{ fontSize: 14, color: JN.text2 }}>
            支持定时 Cron 与单次计划 · 同一账号队列按序安全接力
          </div>
        </div>
      </div>
    </AbsoluteFill>
  )
}
