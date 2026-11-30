import type React from "react"
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion"
import {
  ObsidianCapsule,
  PromoBot,
  QuickActionBarDemo,
  type PromoBotExpr,
  type PromoBotProp,
} from "../components/PromoBot"
import { DemoCursor, SceneHeader, StageBackdrop } from "../components/StageChrome"
import { JN } from "../theme"

interface SceneProps {
  durationInFrames: number
}

/**
 * S04 · 会互动的小机器人与事件小剧场（~20.9s · 重点新增）：
 * 1) 光标环绕视线跟随 + 戳一戳眨眼 / 连戳挤眼 > <
 * 2) 长按 380ms 呼出 5 项安全快捷动作栏 + 拖向屏幕边缘吸附成小耳并悬停探出
 * 3) 真实事件驱动 4 个趣味道具小剧场（80% 餐具压缩 / 缓存存钱罐 / 破百万彩带 / 深夜咖啡）+ 后台终端等权限琥珀提醒
 */
export const Scene04BotTheater: React.FC<SceneProps> = () => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()

  // 阶段划分：
  // 0~310f: 视线跟随 + 戳一戳
  // 310~650f: 长按 380ms 快捷动作栏 + 贴边吸附探出
  // 650~1250f: 4 大真实事件道具剧场 + 底部终端等权限琥珀提醒
  const inQuickStage = frame >= 310 && frame < 650
  const inDockDemo = frame >= 510 && frame < 650

  // 光标轨迹与视线计算
  const orbitAngle = frame * 0.055
  const cursorX =
    frame < 190
      ? 540 + Math.cos(orbitAngle) * 230
      : frame < 310
        ? 392
        : frame < 510
          ? interpolate(frame, [310, 355, 495], [392, 420, 660], { extrapolateRight: "clamp" })
          : interpolate(frame, [510, 565, 620], [520, 885, 865], { extrapolateRight: "clamp" })

  const cursorY =
    frame < 190
      ? 435 + Math.sin(orbitAngle) * 125
      : frame < 310
        ? 432
        : frame < 510
          ? interpolate(frame, [310, 355, 495], [432, 548, 548], { extrapolateRight: "clamp" })
          : 432

  const gazeX = frame < 190 ? Math.cos(orbitAngle) : 0
  const gazeY = frame < 190 ? Math.sin(orbitAngle) : 0

  // 205f 单击眨眼，245~295f 三连戳挤眼 > <
  const isSinglePoke = frame >= 200 && frame <= 214
  const isTripleSqueeze = frame >= 245 && frame <= 302
  const heroExpr: PromoBotExpr = isTripleSqueeze
    ? "drag"
    : isSinglePoke
      ? "happy"
      : inDockDemo
        ? "peek"
        : inQuickStage
          ? "look"
          : "idle"

  // 长按动作栏进度
  const quickOpen =
    frame >= 332 && frame < 508
      ? spring({ frame: frame - 332, fps, config: { damping: 15, stiffness: 180 } })
      : 0
  const activeQuickSlot = interpolate(frame, [355, 490], [0, 4], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  })

  // 贴边吸附位移（在左卡片右缘模拟屏幕边缘）
  const dockShiftX = inDockDemo
    ? interpolate(frame, [510, 560, 600, 635], [0, 250, 250, 175], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.inOut(Easing.cubic),
      })
    : 0

  const theaterCards: {
    startF: number
    prop: PromoBotProp
    expr: PromoBotExpr
    badge: string
    title: string
    detail: string
    accent: string
    p5h: number
  }[] = [
    {
      startF: 640,
      prop: "utensils",
      expr: "worry",
      badge: "上下文 ≥ 80%",
      title: "吃撑举起小餐具 · 提醒压缩",
      detail: "164K / 200K · 点一下无损生成交接摘要",
      accent: JN.warning,
      p5h: 84,
    },
    {
      startF: 760,
      prop: "piggy",
      expr: "happy",
      badge: "Prompt Cache 命中",
      title: "缓存省钱 · 亮出金色存钱罐",
      detail: "本轮命中 128K 缓存 · 直接省下 $1.48",
      accent: JN.primary,
      p5h: 44,
    },
    {
      startF: 880,
      prop: "confetti",
      expr: "surprise",
      badge: "今日突破 1.0M Token",
      title: "里程碑达成 · 撒彩带庆贺",
      detail: "跨 4 个编程工具累计高效产出",
      accent: JN.cyan,
      p5h: 52,
    },
    {
      startF: 1000,
      prop: "coffee",
      expr: "idle",
      badge: "01:30 AM 深夜编码",
      title: "默默端起热咖啡陪你",
      detail: "克制不打扰 · 无嘴巴纯硬件质感",
      accent: "#D49A6A",
      p5h: 36,
    },
  ]

  // 终端等权限琥珀提醒条（1095f+ 弹出）
  const permBanner = spring({
    frame: Math.max(0, frame - 1090),
    fps,
    config: { damping: 14, stiffness: 170 },
  })

  return (
    <AbsoluteFill>
      <StageBackdrop accent="cyan" />

      <SceneHeader
        badge="PART 01 · INTERACTIVE BOT & EVENT THEATER"
        title="不只是状态条"
        highlight="更像桌面的小搭档"
        subtitle="纯眼 16 表情盯鼠标与主窗口 · 戳一戳回应 · 长按 380ms 呼出快捷栏 · 真实事件触发道具小剧场"
      />

      {/* 左舞台：交互操演区（视线跟随 / 戳一戳 / 长按快捷栏 / 贴边小耳） */}
      <div
        style={{
          position: "absolute",
          left: 88,
          top: 242,
          width: 840,
          height: 615,
          borderRadius: 28,
          background: "rgba(21, 25, 23, 0.88)",
          border: `1px solid ${JN.line}`,
          overflow: "hidden",
          padding: "28px 32px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span style={{ fontSize: 20, fontWeight: 800, color: JN.text }}>
            {frame < 310
              ? "① 视线实时跟随 & 戳一戳反馈"
              : frame < 510
                ? "② 长按 380ms · 5 项安全快捷动作栏"
                : "③ 拖到屏幕边缘自动收成小耳 · 悬停探出"}
          </span>
          <span
            style={{
              padding: "5px 13px",
              borderRadius: 999,
              background: "#0B0E0D",
              border: `1px solid ${JN.line}`,
              fontFamily: JN.fontMono,
              fontSize: 13,
              color: JN.primary,
            }}
          >
            {isTripleSqueeze ? "连戳挤眼 > <" : isSinglePoke ? "开心眨眼 ^ ^" : inDockDemo ? "DOCKED EAR" : "16 EXPRESSIONS"}
          </span>
        </div>

        {/* 胶囊实景操演区 */}
        <div
          style={{
            position: "relative",
            flex: 1,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 18,
          }}
        >
          {/* 模拟右边缘发光标尺（贴边演示时高亮） */}
          <div
            style={{
              position: "absolute",
              right: -32,
              top: 16,
              bottom: 16,
              width: 4,
              background: inDockDemo ? JN.primary : "transparent",
              boxShadow: inDockDemo ? `0 0 18px ${JN.primary}` : undefined,
            }}
          />

          <div style={{ transform: `translateX(${dockShiftX}px)` }}>
            {inDockDemo && frame < 598 ? (
              /* 贴边收起小耳形态：靠右直角，只露 Bot 与双额度环 */
              <div
                style={{
                  padding: "10px 14px 10px 12px",
                  borderRadius: "999px 0 0 999px",
                  background: "#0B0E0D",
                  border: "1px solid rgba(61,214,140,0.45)",
                  borderRight: "none",
                  boxShadow: "0 16px 40px rgba(0,0,0,0.65)",
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                }}
              >
                <PromoBot size={58} expr="peek" gazeX={-0.6} p5h={42} p7d={63} frame={frame} />
              </div>
            ) : (
              <ObsidianCapsule
                scale={1.18}
                expr={heroExpr}
                gazeX={gazeX}
                gazeY={gazeY}
                blink={frame >= 198 && frame <= 203 ? 0.12 : 1}
                p5h={42}
                p7d={63}
                frame={frame}
                title="Claude · 主力订阅"
                subtitle="视线跟随光标与主窗口"
                rightMetric="+52.4K"
                glowTone={inQuickStage ? "cyan" : "green"}
              />
            )}
          </div>

          {quickOpen > 0.02 && <QuickActionBarDemo activeIndex={activeQuickSlot} openProgress={quickOpen} />}
        </div>

        {/* 底部 8 个代表表情快览条 */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(8, 1fr)", gap: 8 }}>
          {(
            [
              ["idle", "空闲"],
              ["look", "注视"],
              ["work", "写入"],
              ["relay", "转发"],
              ["happy", "完成"],
              ["drag", "挤眼"],
              ["worry", "预警"],
              ["reset", "重置"],
            ] as [PromoBotExpr, string][]
          ).map(([ex, name]) => (
            <div
              key={ex}
              style={{
                padding: "8px 4px",
                borderRadius: 12,
                background: "#0B0E0D",
                border: `1px solid ${heroExpr === ex ? JN.primary : "rgba(255,255,255,0.06)"}`,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 4,
              }}
            >
              <PromoBot size={28} expr={ex} p5h={ex === "worry" ? 84 : 42} p7d={60} frame={frame} />
              <span style={{ fontSize: 11.5, color: JN.text2 }}>{name}</span>
            </div>
          ))}
        </div>
      </div>

      {/* 左舞台交互光标 */}
      {frame < 645 && (
        <DemoCursor
          x={cursorX}
          y={cursorY}
          clicking={isSinglePoke || isTripleSqueeze || (frame >= 318 && frame <= 495)}
          rippleProgress={
            isSinglePoke
              ? (frame - 200) / 14
              : isTripleSqueeze
                ? ((frame - 245) % 18) / 18
                : 0
          }
        />
      )}

      {/* 右舞台：真实事件触发的 4 个趣味道具小剧场 */}
      <div
        style={{
          position: "absolute",
          right: 88,
          top: 242,
          width: 876,
          height: 615,
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gridTemplateRows: "1fr 1fr",
          gap: 18,
        }}
      >
        {theaterCards.map((card, idx) => {
          const active = frame >= card.startF
          const pop = spring({
            frame: Math.max(0, frame - card.startF),
            fps,
            config: { damping: 14, stiffness: 160 },
          })
          const spotlight = frame >= card.startF && frame < card.startF + 125

          return (
            <div
              key={idx}
              style={{
                borderRadius: 24,
                background: spotlight ? "rgba(25, 32, 29, 0.96)" : "rgba(21, 25, 23, 0.84)",
                border: `1.5px solid ${spotlight ? card.accent : active ? `${card.accent}55` : JN.line}`,
                boxShadow: spotlight ? `0 22px 56px rgba(0,0,0,0.6), 0 0 32px ${card.accent}28` : undefined,
                padding: "24px 26px",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                opacity: active ? 1 : 0.42,
                transform: `scale(${active ? 0.94 + 0.06 * pop : 0.95})`,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span
                  style={{
                    padding: "5px 12px",
                    borderRadius: 999,
                    background: `${card.accent}22`,
                    color: card.accent,
                    fontFamily: JN.fontMono,
                    fontSize: 13,
                    fontWeight: 700,
                  }}
                >
                  {card.badge}
                </span>
                <span style={{ fontSize: 12.5, color: JN.text3, fontFamily: JN.fontMono }}>EVENT #{idx + 1}</span>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 20, margin: "8px 0" }}>
                <PromoBot
                  size={84}
                  expr={card.expr}
                  prop={active ? card.prop : "none"}
                  p5h={card.p5h}
                  p7d={64}
                  frame={frame}
                />
                <div>
                  <div style={{ fontSize: 22, fontWeight: 800, color: JN.text, lineHeight: 1.25 }}>{card.title}</div>
                  <div style={{ fontSize: 14.5, color: JN.text2, marginTop: 8, lineHeight: 1.45 }}>{card.detail}</div>
                </div>
              </div>

              <div
                style={{
                  height: 5,
                  borderRadius: 3,
                  background: JN.track,
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    width: active ? "100%" : "0%",
                    height: "100%",
                    background: card.accent,
                  }}
                />
              </div>
            </div>
          )
        })}
      </div>

      {/* 尾声：后台终端等权限确认的琥珀色提醒 */}
      {frame >= 1090 && (
        <div
          style={{
            position: "absolute",
            left: 88,
            right: 88,
            top: 874,
            height: 60,
            borderRadius: 18,
            background: "rgba(58, 44, 18, 0.94)",
            border: `1.5px solid ${JN.warning}`,
            boxShadow: "0 18px 44px rgba(0,0,0,0.55)",
            padding: "0 26px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            transform: `translateY(${(1 - permBanner) * 20}px)`,
            opacity: permBanner,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: "50%",
                background: JN.warning,
                boxShadow: `0 0 12px ${JN.warning}`,
              }}
            />
            <b style={{ fontSize: 17, color: "#FFF3D6" }}>
              后台终端正在等待确认：Claude Code 请求执行 bash 测试命令（已暂停 18s）
            </b>
          </div>
          <span
            style={{
              padding: "6px 16px",
              borderRadius: 999,
              background: JN.warning,
              color: "#1B1304",
              fontSize: 14,
              fontWeight: 800,
            }}
          >
            点击切回该终端 ›
          </span>
        </div>
      )}
    </AbsoluteFill>
  )
}
