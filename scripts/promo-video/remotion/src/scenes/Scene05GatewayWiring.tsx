import type React from "react"
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion"
import { JoinLoopEmblem, PlatformBadge } from "../components/BrandKit"
import { SceneHeader, StageBackdrop } from "../components/StageChrome"
import { JN } from "../theme"

interface SceneProps {
  durationInFrames: number
}

const VENDORS = [
  { id: "claude", label: "Claude 订阅/Key" },
  { id: "codex", label: "Codex 订阅/Key" },
  { id: "gemini", label: "Gemini" },
  { id: "grok", label: "Grok" },
  { id: "zcode", label: "ZCode" },
  { id: "opencode", label: "OpenCode" },
  { id: "qoder", label: "Qoder" },
  { id: "workbuddy", label: "WorkBuddy" },
  { id: "ollama", label: "Ollama 本地" },
  { id: "croli", label: "Croli" },
  { id: "custom", label: "第三方 API Key" },
]

const FOURTEEN_TOOLS = [
  { id: "claude", name: "Claude Code", cfg: "~/.claude/settings.json" },
  { id: "codex", name: "Codex", cfg: "~/.codex/config.toml" },
  { id: "gemini", name: "Gemini CLI", cfg: "~/.gemini/settings.json" },
  { id: "antigravity", name: "Antigravity CLI", cfg: "~/.gemini/antigravity-cli" },
  { id: "opencode", name: "OpenCode", cfg: "~/.config/opencode.json" },
  { id: "zcode", name: "ZCode", cfg: "~/.zcode/settings.json" },
  { id: "kimi", name: "Kimi CLI", cfg: "~/.kimi/config.toml" },
  { id: "deepseek", name: "DeepSeek Harness", cfg: "~/.dsh/profiles/default" },
  { id: "qoder", name: "Qoder", cfg: "~/.qoder/config.json" },
  { id: "qoder", name: "Qoder CN", cfg: "~/.qoder-cn/config.json" },
  { id: "pi", name: "Pi", cfg: "~/.pi/agent/models.json" },
  { id: "custom", name: "Pencil", cfg: "~/.pencil/model.json" },
  { id: "qwen", name: "Qwen Code", cfg: "~/.qwen/settings.json" },
  { id: "workbuddy", name: "WorkBuddy", cfg: "~/.workbuddy/config.json" },
]

/**
 * S05 · 统一账号池 + 14 个工具一键接入 + 跨协议转发（~18.5s）
 */
export const Scene05GatewayWiring: React.FC<SceneProps> = () => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()

  // 协议流光进度（650f -> 1050f 循环脉冲）
  const beamPhase = ((Math.max(0, frame - 640) * 1.8) % 100) / 100
  const showProto = frame >= 610

  const wiredCount = FOURTEEN_TOOLS.filter((_, idx) => frame >= 210 + idx * 18).length

  return (
    <AbsoluteFill>
      <StageBackdrop accent="emerald" />

      <SceneHeader
        badge="PART 02 · UNIFIED LOCAL MODEL GATEWAY"
        title="本机统一模型路由"
        highlight="14 款工具一键接线 · 跨协议直通"
        subtitle="官方订阅、官方 Key 与第三方 Key 汇聚 127.0.0.1:12731 · 断开逐键无损还原 · 支持自定义工具与 WSL"
      />

      {/* 左栏：11 类多平台账号汇聚中心回环网关 */}
      <div
        style={{
          position: "absolute",
          left: 88,
          top: 238,
          width: 495,
          height: 688,
          borderRadius: 26,
          background: "rgba(21, 25, 23, 0.88)",
          border: `1px solid ${JN.line}`,
          padding: "26px 26px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
        }}
      >
        <div>
          <div style={{ fontSize: 21, fontWeight: 800, color: JN.text }}>多来源账号统一收口</div>
          <div style={{ fontSize: 14, color: JN.text2, marginTop: 4 }}>订阅 OAuth · 官方 API Key · 任意兼容端点</div>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          {VENDORS.map((v, idx) => {
            const p = spring({
              frame: Math.max(0, frame - (14 + idx * 10)),
              fps,
              config: { damping: 14, stiffness: 180 },
            })
            return (
              <div
                key={v.label}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "8px 13px 8px 9px",
                  borderRadius: 14,
                  background: "#0B0E0D",
                  border: "1px solid rgba(255,255,255,0.09)",
                  opacity: p,
                  transform: `translateX(${(1 - p) * -28}px) scale(${0.86 + 0.14 * p})`,
                }}
              >
                <PlatformBadge id={v.id} size={24} bg={false} />
                <span style={{ fontSize: 14, fontWeight: 700, color: JN.text }}>{v.label}</span>
              </div>
            )
          })}
        </div>

        {/* 汇聚箭头 */}
        <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 10, color: JN.primary }}>
          <span style={{ fontFamily: JN.fontMono, fontSize: 13 }}>▼ 全部收进本机单点入口 ▼</span>
        </div>

        {/* 中心网关核心卡 */}
        <div
          style={{
            padding: "20px 22px",
            borderRadius: 22,
            background: "linear-gradient(135deg, rgba(22, 52, 35, 0.92), rgba(11, 14, 13, 0.96))",
            border: `1.5px solid ${JN.primary}`,
            boxShadow: "0 18px 46px rgba(61, 214, 140, 0.22)",
            display: "flex",
            alignItems: "center",
            gap: 16,
          }}
        >
          <JoinLoopEmblem size={46} frame={frame} fps={fps} />
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 18, fontWeight: 800, color: JN.text }}>Jolu 本地模型路由</span>
              <span
                style={{
                  padding: "2px 9px",
                  borderRadius: 999,
                  background: JN.primary,
                  color: JN.onPrimary,
                  fontSize: 12,
                  fontWeight: 800,
                }}
              >
                中转中
              </span>
            </div>
            <div style={{ fontFamily: JN.fontMono, fontSize: 20, fontWeight: 800, color: JN.primary, marginTop: 4 }}>
              127.0.0.1:12731
            </div>
          </div>
        </div>
      </div>

      {/* 右上主区：14 个内置工具开关连续拨绿 + 修改差异与逐键还原徽章 */}
      <div
        style={{
          position: "absolute",
          left: 608,
          right: 88,
          top: 238,
          height: showProto ? 430 : 688,
          borderRadius: 26,
          background: "rgba(21, 25, 23, 0.88)",
          border: `1px solid ${JN.line}`,
          padding: "22px 26px",
          display: "flex",
          flexDirection: "column",
          gap: 14,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span style={{ fontSize: 21, fontWeight: 800, color: JN.text }}>Agent 一键接线矩阵</span>
            <span
              style={{
                padding: "4px 12px",
                borderRadius: 999,
                background: JN.primarySoft,
                color: JN.primary,
                fontFamily: JN.fontMono,
                fontSize: 14,
                fontWeight: 800,
              }}
            >
              已接入 {wiredCount} / 14
            </span>
          </div>

          <div style={{ display: "flex", gap: 10 }}>
            <span
              style={{
                padding: "5px 12px",
                borderRadius: 999,
                background: "#0B0E0D",
                border: "1px solid rgba(61,214,140,0.35)",
                fontSize: 13,
                fontWeight: 700,
                color: JN.primaryInk,
              }}
            >
              ↺ 断开自动逐键还原原配置
            </span>
            <span
              style={{
                padding: "5px 12px",
                borderRadius: 999,
                background: "#0B0E0D",
                border: `1px solid ${JN.line}`,
                fontSize: 13,
                fontWeight: 600,
                color: JN.cyan,
              }}
            >
              + 自定义 JSON/TOML/ENV & WSL 接线
            </span>
          </div>
        </div>

        {/* 14 个工具网格（7x2 或紧凑排布） */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(4, 1fr)",
            gap: 10,
            flex: 1,
          }}
        >
          {FOURTEEN_TOOLS.slice(0, 12).map((tool, idx) => {
            const on = frame >= 210 + idx * 18
            const toggleP = interpolate(frame, [210 + idx * 18, 224 + idx * 18], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.out(Easing.cubic),
            })
            return (
              <div
                key={tool.name}
                style={{
                  padding: "11px 14px",
                  borderRadius: 16,
                  background: "#0B0E0D",
                  border: `1px solid ${on ? "rgba(61,214,140,0.42)" : "rgba(255,255,255,0.07)"}`,
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                }}
              >
                <PlatformBadge id={tool.id} size={28} />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: 14.5, fontWeight: 700, color: JN.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {tool.name}
                  </div>
                  <div style={{ fontSize: 11.5, fontFamily: JN.fontMono, color: JN.text3, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {tool.cfg}
                  </div>
                </div>
                {/* iOS/R1 胶囊拨杆 */}
                <div
                  style={{
                    width: 40,
                    height: 22,
                    borderRadius: 999,
                    background: on ? JN.primary : JN.track,
                    padding: 2,
                    display: "flex",
                    alignItems: "center",
                  }}
                >
                  <div
                    style={{
                      width: 18,
                      height: 18,
                      borderRadius: "50%",
                      background: on ? "#041A0E" : "#8E9893",
                      transform: `translateX(${toggleP * 18}px)`,
                    }}
                  />
                </div>
              </div>
            )
          })}
        </div>

        {/* 第 13/14 工具 + 写入差异预览条 */}
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {FOURTEEN_TOOLS.slice(12).map((tool, idx) => {
            const on = frame >= 210 + (12 + idx) * 18
            return (
              <div
                key={tool.name}
                style={{
                  width: 280,
                  padding: "9px 14px",
                  borderRadius: 14,
                  background: "#0B0E0D",
                  border: `1px solid ${on ? "rgba(61,214,140,0.42)" : "rgba(255,255,255,0.07)"}`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <PlatformBadge id={tool.id} size={24} />
                  <span style={{ fontSize: 14, fontWeight: 700, color: JN.text }}>{tool.name}</span>
                </div>
                <span style={{ fontSize: 12, fontWeight: 700, color: on ? JN.primary : JN.text3 }}>
                  {on ? "● 已接入" : "○ 待接入"}
                </span>
              </div>
            )
          })}

          <div
            style={{
              flex: 1,
              padding: "9px 16px",
              borderRadius: 14,
              background: "rgba(22, 52, 35, 0.45)",
              border: "1px solid rgba(61,214,140,0.3)",
              fontFamily: JN.fontMono,
              fontSize: 12.5,
              color: JN.primaryInk,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            diff 预览: + base_url = &quot;http://127.0.0.1:12731/v1&quot; （保留原登录态与其余键）
          </div>
        </div>
      </div>

      {/* 右下区（610f+ 展开）：跨协议自动翻译流光管线 */}
      {showProto && (
        <div
          style={{
            position: "absolute",
            left: 608,
            right: 88,
            top: 686,
            height: 240,
            borderRadius: 26,
            background: "rgba(15, 22, 26, 0.94)",
            border: `1.5px solid ${JN.cyan}88`,
            boxShadow: "0 24px 60px rgba(0,0,0,0.6), 0 0 36px rgba(90,200,250,0.16)",
            padding: "22px 28px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            opacity: spring({ frame: frame - 610, fps, config: { damping: 16, stiffness: 160 } }),
          }}
        >
          {/* 输入侧：纯 Chat 接口第三方模型 */}
          <div
            style={{
              width: 300,
              padding: "18px 20px",
              borderRadius: 18,
              background: "#0B0E0D",
              border: `1px solid ${JN.line}`,
            }}
          >
            <div style={{ fontFamily: JN.fontMono, fontSize: 12.5, color: JN.warning, fontWeight: 700 }}>
              UPSTREAM · 仅支持 OpenAI Chat
            </div>
            <div style={{ fontSize: 19, fontWeight: 800, color: JN.text, marginTop: 6 }}>
              第三方 / 开源大模型
            </div>
            <div style={{ fontFamily: JN.fontMono, fontSize: 13, color: JN.text2, marginTop: 6 }}>
              POST /v1/chat/completions
            </div>
          </div>

          {/* 动画流光轨道 1 */}
          <div style={{ flex: 1, position: "relative", height: 6, margin: "0 14px", background: JN.track, borderRadius: 3 }}>
            <div
              style={{
                position: "absolute",
                left: `${beamPhase * 75}%`,
                top: -3,
                width: "25%",
                height: 12,
                borderRadius: 999,
                background: `linear-gradient(90deg, transparent, ${JN.cyan}, ${JN.primary})`,
                boxShadow: `0 0 18px ${JN.cyan}`,
              }}
            />
          </div>

          {/* 中心 Jolu 协议转换核 */}
          <div
            style={{
              padding: "16px 22px",
              borderRadius: 20,
              background: JN.cyanSoft,
              border: `1.5px solid ${JN.cyan}`,
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: 17, fontWeight: 800, color: JN.text }}>Jolu 跨协议转换</div>
            <div style={{ fontFamily: JN.fontMono, fontSize: 12.5, color: JN.cyan, marginTop: 4 }}>
              工具调用 · 流式块 · 压缩代办
            </div>
          </div>

          {/* 动画流光轨道 2 */}
          <div style={{ flex: 1, position: "relative", height: 6, margin: "0 14px", background: JN.track, borderRadius: 3 }}>
            <div
              style={{
                position: "absolute",
                left: `${beamPhase * 75}%`,
                top: -3,
                width: "25%",
                height: 12,
                borderRadius: 999,
                background: `linear-gradient(90deg, transparent, ${JN.primary}, #FFFFFF)`,
                boxShadow: `0 0 18px ${JN.primary}`,
              }}
            />
          </div>

          {/* 输出侧：Claude Code + Codex */}
          <div style={{ display: "flex", flexDirection: "column", gap: 12, width: 365 }}>
            <div
              style={{
                padding: "12px 16px",
                borderRadius: 15,
                background: "#0B0E0D",
                border: "1px solid rgba(61,214,140,0.45)",
                display: "flex",
                alignItems: "center",
                gap: 10,
              }}
            >
              <PlatformBadge id="claude" size={26} />
              <div>
                <div style={{ fontSize: 15, fontWeight: 800, color: JN.text }}>Claude Code</div>
                <div style={{ fontFamily: JN.fontMono, fontSize: 12, color: JN.primary }}>Anthropic Messages 协议</div>
              </div>
            </div>

            <div
              style={{
                padding: "12px 16px",
                borderRadius: 15,
                background: "#0B0E0D",
                border: "1px solid rgba(90,200,250,0.45)",
                display: "flex",
                alignItems: "center",
                gap: 10,
              }}
            >
              <PlatformBadge id="codex" size={26} />
              <div>
                <div style={{ fontSize: 15, fontWeight: 800, color: JN.text }}>Codex（保留登录态）</div>
                <div style={{ fontFamily: JN.fontMono, fontSize: 12, color: JN.cyan }}>Responses V2 + jolu1: 远程压缩代办</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </AbsoluteFill>
  )
}
