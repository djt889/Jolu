import type React from "react"
import { AbsoluteFill, spring, useCurrentFrame, useVideoConfig } from "remotion"
import { PlatformBadge } from "../components/BrandKit"
import { SceneHeader, StageBackdrop } from "../components/StageChrome"
import { JN } from "../theme"

interface SceneProps {
  durationInFrames: number
}

/**
 * S09 · Skills / MCP 汇聚 + 礼券签到与本地沉淀（~13.9s）：
 * 前半重点：扩展与工具 · MCP（网关汇聚开关点亮，同步 8 家 Agent + 禁用高风险 drop_table）
 * 后半重点：一键签到礼券连盖三枚圆章（含自动签到与 ZCode 礼包）+ 本地 SQLite 用量统计 / 会话压缩交接 MD
 */
export const Scene09Ecosystem: React.FC<SceneProps> = () => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()

  const secondHalf = frame >= 380

  const checkinVendors = [
    { id: "zcode", name: "ZCode · 每日礼包", reward: "+500 积分礼券", stampFrame: 405 },
    { id: "qoder", name: "Qoder · 开发者福利", reward: "+100 Fast 额度", stampFrame: 445 },
    { id: "workbuddy", name: "WorkBuddy · 签到券", reward: "+$2.00 体验金", stampFrame: 485 },
  ]

  return (
    <AbsoluteFill>
      <StageBackdrop accent="emerald" />

      <SceneHeader
        badge="PART 03 · SKILLS / MCP HUB · AUTO CHECK-IN · LOCAL SQLITE"
        title="生态同步与本地沉淀"
        highlight="一处配置 · 全栈省心"
      />

      <div
        style={{
          position: "absolute",
          left: 88,
          right: 88,
          top: 232,
          height: 684,
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 24,
        }}
      >
        {/* 左栏：Skills & MCP 一处配置同步 8 家工具 + 高危工具屏蔽 */}
        <div
          style={{
            borderRadius: 28,
            background: "rgba(21, 25, 23, 0.92)",
            border: `1.5px solid ${!secondHalf ? JN.primary : JN.line}`,
            boxShadow: !secondHalf ? "0 26px 64px rgba(0,0,0,0.6), 0 0 32px rgba(61,214,140,0.16)" : undefined,
            padding: "28px 30px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div>
              <div style={{ fontSize: 23, fontWeight: 800, color: JN.text }}>Skills & MCP 网关汇聚</div>
              <div style={{ fontSize: 14.5, color: JN.text2, marginTop: 4 }}>
                一处配置同步 8 家工具 · 支持 Git 导入与单工具按需启停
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
              ● 网关汇聚 ON
            </span>
          </div>

          {/* 8 家同步 Agent 徽章排 */}
          <div
            style={{
              padding: "16px 18px",
              borderRadius: 18,
              background: "#0B0E0D",
              border: `1px solid ${JN.line}`,
            }}
          >
            <div style={{ fontSize: 13, color: JN.text2, marginBottom: 12 }}>已同步生效的 8 个工具目录</div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              {["claude", "codex", "gemini", "opencode", "zcode", "qoder", "kimi", "workbuddy"].map((id, i) => {
                const p = spring({ frame: Math.max(0, frame - i * 10), fps, config: { damping: 14, stiffness: 180 } })
                return (
                  <div key={id} style={{ transform: `scale(${p})` }}>
                    <PlatformBadge id={id} size={42} />
                  </div>
                )
              })}
            </div>
          </div>

          {/* MCP 工具级精细屏蔽演示 */}
          <div style={{ display: "flex", flexDirection: "column", gap: 11 }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: JN.text2 }}>细粒度安全管控（单工具一键屏蔽高危操作）</div>
            {[
              { name: "postgres.query_readonly", desc: "只读结构与慢查询分析", allowed: true },
              { name: "jolu.builtin_web_search", desc: "内置联网搜索 MCP", allowed: true },
              { name: "postgres.drop_table", desc: "高风险删表工具 · 已在网关层拦截禁用", allowed: false },
            ].map((item) => (
              <div
                key={item.name}
                style={{
                  padding: "13px 18px",
                  borderRadius: 15,
                  background: item.allowed ? "#0B0E0D" : JN.dangerSoft,
                  border: `1px solid ${item.allowed ? "rgba(255,255,255,0.07)" : JN.danger}`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <div>
                  <div style={{ fontFamily: JN.fontMono, fontSize: 14.5, fontWeight: 700, color: JN.text }}>
                    {item.name}
                  </div>
                  <div style={{ fontSize: 12.5, color: item.allowed ? JN.text2 : JN.danger }}>{item.desc}</div>
                </div>
                <span
                  style={{
                    padding: "4px 12px",
                    borderRadius: 999,
                    background: item.allowed ? JN.primarySoft : JN.danger,
                    color: item.allowed ? JN.primary : "#1A0506",
                    fontSize: 12.5,
                    fontWeight: 800,
                  }}
                >
                  {item.allowed ? "允许" : "✕ 已禁用"}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* 右栏：上面一键签到连盖三章 + 下面本地 SQLite 用量与会话压缩交接 */}
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          {/* 一键签到礼券卡 */}
          <div
            style={{
              flex: 1.12,
              borderRadius: 28,
              background: "rgba(21, 25, 23, 0.92)",
              border: `1.5px solid ${secondHalf ? JN.primary : JN.line}`,
              boxShadow: secondHalf ? "0 26px 64px rgba(0,0,0,0.6), 0 0 32px rgba(61,214,140,0.18)" : undefined,
              padding: "24px 28px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ fontSize: 22, fontWeight: 800, color: JN.text }}>每日福利礼券 · 自动签到</span>
              <span
                style={{
                  padding: "5px 14px",
                  borderRadius: 999,
                  background: JN.primarySoft,
                  color: JN.primary,
                  fontSize: 13.5,
                  fontWeight: 800,
                }}
              >
                ⏰ 每日自动签到已开启
              </span>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
              {checkinVendors.map((v) => {
                const stamped = frame >= v.stampFrame
                const stampScale = spring({
                  frame: Math.max(0, frame - v.stampFrame),
                  fps,
                  config: { damping: 11, stiffness: 220 },
                })
                return (
                  <div
                    key={v.name}
                    style={{
                      position: "relative",
                      padding: "18px 16px",
                      borderRadius: 18,
                      background: "#0B0E0D",
                      border: `1.5px dashed ${stamped ? JN.primary : "rgba(255,255,255,0.14)"}`,
                      overflow: "hidden",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
                      <PlatformBadge id={v.id} size={26} />
                      <span style={{ fontSize: 14, fontWeight: 700, color: JN.text }}>{v.name.split(" · ")[0]}</span>
                    </div>
                    <div style={{ fontSize: 13, color: JN.text2 }}>{v.name.split(" · ")[1]}</div>
                    <div style={{ fontSize: 17, fontWeight: 800, color: JN.primary, marginTop: 8 }}>{v.reward}</div>

                    {stamped && (
                      <div
                        style={{
                          position: "absolute",
                          right: 10,
                          bottom: 10,
                          width: 54,
                          height: 54,
                          borderRadius: "50%",
                          border: `2.5px solid ${JN.primary}`,
                          color: JN.primary,
                          display: "grid",
                          placeItems: "center",
                          fontSize: 12,
                          fontWeight: 900,
                          transform: `rotate(-16deg) scale(${2.1 - 1.1 * stampScale})`,
                          opacity: stampScale,
                          background: "rgba(6, 26, 15, 0.82)",
                        }}
                      >
                        已领取
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          {/* 本地 SQLite 用量统计 + 会话搜索与压缩交接 MD */}
          <div
            style={{
              flex: 0.88,
              borderRadius: 28,
              background: "rgba(21, 25, 23, 0.92)",
              border: `1px solid ${JN.line}`,
              padding: "22px 28px",
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 18,
            }}
          >
            <div style={{ padding: "16px 18px", borderRadius: 18, background: "#0B0E0D", border: `1px solid ${JN.line}` }}>
              <div style={{ fontFamily: JN.fontMono, fontSize: 12.5, color: JN.cyan, fontWeight: 700 }}>
                LOCAL SQLITE · 用量统计
              </div>
              <div style={{ fontSize: 19, fontWeight: 800, color: JN.text, marginTop: 6 }}>
                9 大工具增量采集 · 成本归因
              </div>
              <div style={{ fontSize: 13.5, color: JN.text2, marginTop: 8 }}>
                热力图、趋势、调用明细与 CSV / OTLP 导出全在本地沉淀
              </div>
            </div>

            <div style={{ padding: "16px 18px", borderRadius: 18, background: "#0B0E0D", border: "1px solid rgba(61,214,140,0.35)" }}>
              <div style={{ fontFamily: JN.fontMono, fontSize: 12.5, color: JN.primary, fontWeight: 700 }}>
                HANDOFF.MD · 跨工具接力
              </div>
              <div style={{ fontSize: 19, fontWeight: 800, color: JN.text, marginTop: 6 }}>
                全文搜索会话 · 一键压缩交接
              </div>
              <div style={{ fontSize: 13.5, color: JN.text2, marginTop: 8 }}>
                提炼关键决策与改动清单，从 Codex 秒换 Claude Code 接着聊
              </div>
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  )
}
