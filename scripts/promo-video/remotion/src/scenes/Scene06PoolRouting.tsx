import type React from "react"
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion"
import { PlatformBadge } from "../components/BrandKit"
import { ObsidianCapsule } from "../components/PromoBot"
import { SceneHeader, StageBackdrop } from "../components/StageChrome"
import { JN } from "../theme"

interface SceneProps {
  durationInFrames: number
}

/**
 * S06 · 厂商模型池轮替 + 智能路由分组（~19.8s · 核心高权重幕）：
 * 1) 屏幕顶部常驻黑曜石胶囊灵动岛，实时联动显示「工具 → 分组 → 来源」与毫秒级改道提示
 * 2) 左卡特写模型池：同一厂商 3 把 Key 顺位排队，① 撞 429 标橙冷却 → 0ms 切到 ② 绿灯接棒
 * 3) 右卡特写路由分组 group/coding：按意图难易与剩余额度自动分流（难题走主力、轻活省成本）+ 局域网共享与直连兜底
 */
export const Scene06PoolRouting: React.FC<SceneProps> = () => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()

  // 195f: Key ① 触发限流冷却，流量无缝切换到 Key ②
  const failoverTriggered = frame >= 195
  const failoverShift = interpolate(frame, [195, 222], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  })

  // 510f+: 重点点亮右侧路由分组 group/coding 按意图分流
  const inGroupFocus = frame >= 500
  const pulse = ((frame * 1.9) % 100) / 100

  const topRelay = !failoverTriggered
    ? {
        agentId: "claude",
        agentLabel: "Claude Code",
        target: "deepseek-pool · Key ①",
        stateText: "转发中",
        tone: "cyan" as const,
      }
    : !inGroupFocus
      ? {
          agentId: "claude",
          agentLabel: "Claude Code",
          target: "deepseek-pool · ↻ Key ② 接棒",
          stateText: "✓ 0ms 切换",
          tone: "green" as const,
        }
      : {
          agentId: "codex",
          agentLabel: "Codex",
          target: "group/coding → claude-opus-4-1",
          stateText: "主力路由 · 920ms",
          tone: "cyan" as const,
        }

  const keys = [
    {
      rank: "①",
      name: "主用 Key · Pro",
      mask: "sk-ds-••••9f2a",
      status: failoverTriggered ? "限流冷却 12m" : "当前优先 · 转发中",
      tone: failoverTriggered ? "amber" : "green",
      sub: failoverTriggered ? "HTTP 429 → 自动退避冷却" : "余额 $18.40 · 顺位 #1",
    },
    {
      rank: "②",
      name: "备用 Key · Team",
      mask: "sk-ds-••••3c81",
      status: failoverTriggered ? "绿灯接棒 · 活跃中" : "顺位候补",
      tone: failoverTriggered ? "green" : "muted",
      sub: failoverTriggered ? "0ms 无感顶上 · 请求零中断" : "余额 $42.00 · 顺位 #2",
    },
    {
      rank: "③",
      name: "赠送额度 Key",
      mask: "sk-ds-••••7e04",
      status: "顺位候补 #3",
      tone: "muted",
      sub: "到期优先消耗池 · 兜底待命",
    },
  ]

  return (
    <AbsoluteFill>
      <StageBackdrop accent="cyan" />

      <SceneHeader
        badge="PART 02 · VENDOR POOL ROTATION & SMART ROUTING GROUPS"
        title="多 Key 毫秒级轮替"
        highlight="跨厂商智能路由分组"
      />

      {/* 屏幕右上常驻联动灵动岛：实时反馈转发路线与 Key 接棒 */}
      <div
        style={{
          position: "absolute",
          right: 88,
          top: 62,
          zIndex: 30,
        }}
      >
        <ObsidianCapsule
          scale={1.04}
          expr="relay"
          p5h={46}
          p7d={62}
          frame={frame}
          relayRoute={topRelay}
          glowTone={failoverTriggered && !inGroupFocus ? "green" : "cyan"}
        />
      </div>

      {/* 左主卡：厂商模型池 3 把 Key 自动顺位轮替（对齐 gateway-pool.png） */}
      <div
        style={{
          position: "absolute",
          left: 88,
          top: 220,
          width: 840,
          height: 640,
          borderRadius: 28,
          background: "rgba(21, 25, 23, 0.9)",
          border: `1.5px solid ${!inGroupFocus ? JN.primary : JN.line}`,
          boxShadow: !inGroupFocus ? "0 28px 70px rgba(0,0,0,0.6), 0 0 34px rgba(61,214,140,0.16)" : undefined,
          padding: "28px 32px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <PlatformBadge id="deepseek" size={42} />
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ fontSize: 24, fontWeight: 800, color: JN.text }}>DeepSeek 厂商模型池</span>
              <span
                style={{
                  padding: "4px 12px",
                  borderRadius: 999,
                  background: JN.primarySoft,
                  color: JN.primary,
                  fontSize: 13.5,
                  fontWeight: 800,
                }}
              >
                3 把 Key 自动轮替
              </span>
            </div>
            <div style={{ fontSize: 14.5, color: JN.text2, marginTop: 4 }}>
              默认先用第 1 把；额度耗尽或 429 限流时毫秒级切下一把
            </div>
          </div>
        </div>

        {/* 3 把 Key 顺位卡片 + 流量切换光轨 */}
        <div style={{ position: "relative", display: "flex", flexDirection: "column", gap: 16 }}>
          {/* 左侧动态接棒指示游标 */}
          <div
            style={{
              position: "absolute",
              left: -14,
              top: 28 + failoverShift * 134,
              width: 6,
              height: 64,
              borderRadius: 4,
              background: JN.primary,
              boxShadow: `0 0 18px ${JN.primary}`,
            }}
          />

          {keys.map((k) => {
            const isGreen = k.tone === "green"
            const isAmber = k.tone === "amber"
            return (
              <div
                key={k.rank}
                style={{
                  padding: "20px 24px",
                  borderRadius: 20,
                  background: isGreen ? "rgba(22, 52, 35, 0.55)" : isAmber ? "rgba(58, 44, 18, 0.45)" : "#0B0E0D",
                  border: `1.5px solid ${isGreen ? JN.primary : isAmber ? JN.warning : "rgba(255,255,255,0.08)"}`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <span
                      style={{
                        fontFamily: JN.fontMono,
                        fontSize: 20,
                        fontWeight: 800,
                        color: isGreen ? JN.primary : isAmber ? JN.warning : JN.text2,
                      }}
                    >
                      {k.rank}
                    </span>
                    <span style={{ fontSize: 19, fontWeight: 800, color: JN.text }}>{k.name}</span>
                    <span style={{ fontFamily: JN.fontMono, fontSize: 14, color: JN.text3 }}>{k.mask}</span>
                  </div>
                  <div style={{ fontSize: 14, color: isGreen ? JN.primaryInk : isAmber ? JN.warning : JN.text2, marginTop: 6 }}>
                    {k.sub}
                  </div>
                </div>

                <span
                  style={{
                    padding: "7px 15px",
                    borderRadius: 999,
                    background: isGreen ? JN.primary : isAmber ? JN.warningSoft : "rgba(255,255,255,0.06)",
                    color: isGreen ? JN.onPrimary : isAmber ? JN.warning : JN.text2,
                    fontSize: 14,
                    fontWeight: 800,
                  }}
                >
                  ● {k.status}
                </span>
              </div>
            )
          })}
        </div>

        <div
          style={{
            padding: "13px 18px",
            borderRadius: 16,
            background: "#0B0E0D",
            border: `1px solid ${JN.line}`,
            display: "flex",
            justifyContent: "space-between",
            fontSize: 14,
            color: JN.text2,
          }}
        >
          <span>同样支持多订阅账号合并（如 2 个 Claude Pro 订阅轮替）</span>
          <span style={{ color: JN.primary, fontWeight: 700 }}>已开启 4 个模型 ✓</span>
        </div>
      </div>

      {/* 右主卡：智能路由分组 group/coding 按意图/额度分流 */}
      <div
        style={{
          position: "absolute",
          right: 88,
          top: 220,
          width: 876,
          height: 640,
          borderRadius: 28,
          background: "rgba(21, 25, 23, 0.9)",
          border: `1.5px solid ${inGroupFocus ? JN.cyan : JN.line}`,
          boxShadow: inGroupFocus ? "0 28px 70px rgba(0,0,0,0.6), 0 0 36px rgba(90,200,250,0.18)" : undefined,
          padding: "28px 32px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <span style={{ fontSize: 24, fontWeight: 800, color: JN.text }}>路由分组</span>
              <span
                style={{
                  padding: "4px 12px",
                  borderRadius: 999,
                  background: JN.cyanSoft,
                  color: JN.cyan,
                  fontFamily: JN.fontMono,
                  fontSize: 15,
                  fontWeight: 800,
                }}
              >
                group/coding
              </span>
            </div>
            <div style={{ fontSize: 14.5, color: JN.text2, marginTop: 4 }}>
              支持按剩余额度、顺位兜底、轮转或「按任务难易意图」自动分流
            </div>
          </div>

          <span
            style={{
              padding: "6px 14px",
              borderRadius: 999,
              background: JN.primarySoft,
              color: JN.primary,
              fontSize: 13.5,
              fontWeight: 800,
            }}
          >
            策略：按难易省钱
          </span>
        </div>

        {/* 意图分流双通道动态拓扑 */}
        <div style={{ display: "flex", flexDirection: "column", gap: 20, margin: "8px 0" }}>
          {/* 通道 A：复杂架构难题 -> 主力强模型链 */}
          <div
            style={{
              position: "relative",
              padding: "22px 24px",
              borderRadius: 22,
              background: "#0B0E0D",
              border: `1.5px solid ${inGroupFocus ? JN.cyan : "rgba(255,255,255,0.09)"}`,
              overflow: "hidden",
            }}
          >
            <div
              style={{
                position: "absolute",
                left: `${pulse * 85}%`,
                top: 0,
                width: 140,
                height: 3,
                background: `linear-gradient(90deg, transparent, ${JN.cyan}, transparent)`,
              }}
            />
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <span style={{ fontSize: 15, fontWeight: 700, color: JN.cyan }}>🧠 复杂任务 / 跨模块架构重构</span>
              <span style={{ fontFamily: JN.fontMono, fontSize: 13, color: JN.text2 }}>自动走主力高智商链</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div
                style={{
                  padding: "10px 16px",
                  borderRadius: 14,
                  background: "rgba(90,200,250,0.14)",
                  border: `1px solid ${JN.cyan}`,
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <PlatformBadge id="claude" size={22} bg={false} />
                <span style={{ fontFamily: JN.fontMono, fontSize: 15, fontWeight: 700, color: JN.text }}>
                  claude-opus-4-1
                </span>
              </div>
              <span style={{ color: JN.text3, fontWeight: 700 }}>没额度兜底 →</span>
              <div
                style={{
                  padding: "10px 16px",
                  borderRadius: 14,
                  background: JN.surface,
                  border: `1px solid ${JN.line}`,
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <PlatformBadge id="codex" size={22} bg={false} />
                <span style={{ fontFamily: JN.fontMono, fontSize: 15, fontWeight: 700, color: JN.text }}>gpt-5</span>
              </div>
            </div>
          </div>

          {/* 通道 B：日常小改 / 检索总结 -> 轻量快模型 */}
          <div
            style={{
              position: "relative",
              padding: "22px 24px",
              borderRadius: 22,
              background: "#0B0E0D",
              border: `1.5px solid ${inGroupFocus ? JN.primary : "rgba(255,255,255,0.09)"}`,
              overflow: "hidden",
            }}
          >
            <div
              style={{
                position: "absolute",
                left: `${((pulse + 0.45) % 1) * 85}%`,
                top: 0,
                width: 140,
                height: 3,
                background: `linear-gradient(90deg, transparent, ${JN.primary}, transparent)`,
              }}
            />
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <span style={{ fontSize: 15, fontWeight: 700, color: JN.primary }}>⚡ 简单小改 / 补注释 / 子代理检索</span>
              <span style={{ fontFamily: JN.fontMono, fontSize: 13, color: JN.primaryInk }}>自动省下 ~82% Token 成本</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div
                style={{
                  padding: "10px 16px",
                  borderRadius: 14,
                  background: JN.primarySoft,
                  border: `1px solid ${JN.primary}`,
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <PlatformBadge id="deepseek" size={22} bg={false} />
                <span style={{ fontFamily: JN.fontMono, fontSize: 15, fontWeight: 700, color: JN.text }}>
                  deepseek-v4.1
                </span>
              </div>
              <span style={{ color: JN.text3, fontWeight: 700 }}>→</span>
              <div
                style={{
                  padding: "10px 16px",
                  borderRadius: 14,
                  background: JN.surface,
                  border: `1px solid ${JN.line}`,
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <PlatformBadge id="gemini" size={22} bg={false} />
                <span style={{ fontFamily: JN.fontMono, fontSize: 15, fontWeight: 700, color: JN.text }}>
                  gemini-2.5-flash
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* 角落高价值能力徽章条 */}
        <div
          style={{
            display: "flex",
            gap: 12,
            opacity: spring({ frame: Math.max(0, frame - 680), fps, config: { damping: 16, stiffness: 150 } }) * 0.65 + 0.35,
          }}
        >
          <div
            style={{
              flex: 1,
              padding: "12px 16px",
              borderRadius: 15,
              background: "#0B0E0D",
              border: `1px solid ${JN.line}`,
              fontSize: 13.5,
              fontWeight: 700,
              color: JN.text,
            }}
          >
            🔐 局域网受控共享 · 独立预算限额客户端 Key
          </div>
          <div
            style={{
              flex: 1,
              padding: "12px 16px",
              borderRadius: 15,
              background: "#0B0E0D",
              border: `1px solid ${JN.line}`,
              fontSize: 13.5,
              fontWeight: 700,
              color: JN.primaryInk,
            }}
          >
            🛡 网关停止或异常 · 自动切回工具直连兜底
          </div>
        </div>
      </div>
    </AbsoluteFill>
  )
}
