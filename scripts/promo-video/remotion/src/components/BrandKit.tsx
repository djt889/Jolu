import type React from "react"
import { Easing, Img, interpolate, spring, staticFile } from "remotion"
import { JN, clamp01 } from "../theme"

/**
 * frontend/startup.html 同源 Kalam 700 "welcome" 字形路径
 */
const WELCOME_PATH_D =
  "M625.5 -528.0Q653.0 -528.0 686.5 -509.0Q720.0 -490.0 720.0 -469.0Q720.0 -448.0 686.0 -327.0Q652.0 -206.0 579.5 -109.5Q507.0 -13.0 472.0 -13.0L472.0 -13.0Q458.0 -13.0 430.0 -33.0Q402.0 -53.0 390.0 -78.0L390.0 -78.0Q369.0 -119.0 369.0 -318.0L369.0 -318.0Q326.0 -178.0 271.0 -95.5Q216.0 -13.0 182.0 -13.0L182.0 -13.0Q167.0 -13.0 138.5 -33.0Q110.0 -53.0 102.0 -73.0L102.0 -73.0Q80.0 -127.0 60.0 -279.0Q40.0 -431.0 40.0 -487.0L40.0 -487.0Q40.0 -528.0 68.0 -528.0L68.0 -528.0Q106.0 -528.0 146.0 -482.0Q186.0 -436.0 186.0 -410.0L186.0 -410.0Q186.0 -265.0 189.0 -179.0L189.0 -179.0Q229.0 -240.0 261.5 -331.0Q294.0 -422.0 314.0 -475.0Q334.0 -528.0 356.0 -528.0L356.0 -528.0Q400.0 -528.0 443.0 -485.5Q486.0 -443.0 486.0 -399.0L486.0 -399.0Q486.0 -379.0 479.5 -316.0Q473.0 -253.0 473.0 -221.0Q473.0 -189.0 477.0 -168.0L477.0 -168.0Q510.0 -201.0 534.5 -265.0Q559.0 -329.0 570.0 -386.0L570.0 -386.0Q598.0 -528.0 625.5 -528.0M1183.0 -341.0Q1183.0 -292.0 1116.5 -253.0Q1050.0 -214.0 980.0 -214.0Q910.0 -214.0 865.0 -224.0L865.0 -224.0Q856.0 -197.0 856.0 -170.0Q856.0 -143.0 865.0 -131.5Q874.0 -120.0 910.0 -120.0L910.0 -120.0Q985.0 -120.0 1038.5 -134.0Q1092.0 -148.0 1094.0 -148.0L1094.0 -148.0Q1135.0 -148.0 1135.0 -121.0L1135.0 -121.0Q1135.0 -82.0 1070.5 -47.0Q1006.0 -12.0 921.5 -12.0Q837.0 -12.0 786.0 -65.0Q735.0 -118.0 735.0 -190.5Q735.0 -263.0 777.5 -342.0Q820.0 -421.0 884.0 -474.5Q948.0 -528.0 1011.5 -528.0Q1075.0 -528.0 1129.0 -465.5Q1183.0 -403.0 1183.0 -341.0L1183.0 -341.0M1067.0 -357.0Q1067.0 -367.0 1046.0 -386.0Q1025.0 -405.0 1006.5 -405.0Q988.0 -405.0 959.0 -378.5Q930.0 -352.0 904.0 -310.0L904.0 -310.0Q913.0 -309.0 930.0 -309.0L930.0 -309.0Q1067.0 -309.0 1067.0 -357.0L1067.0 -357.0M1364.0 -808.0Q1388.0 -808.0 1426.0 -764.0Q1464.0 -720.0 1464.0 -680.0Q1464.0 -640.0 1452.0 -537.5Q1440.0 -435.0 1427.0 -374.0L1427.0 -374.0Q1344.0 -12.0 1311.0 -12.0L1311.0 -12.0Q1289.0 -12.0 1256.5 -47.5Q1224.0 -83.0 1224.0 -106.0L1224.0 -106.0Q1224.0 -108.0 1251.0 -210.0Q1278.0 -312.0 1305.5 -472.5Q1333.0 -633.0 1333.0 -779.0L1333.0 -779.0Q1333.0 -808.0 1364.0 -808.0L1364.0 -808.0M1489.0 -169.0L1489.0 -169.0Q1489.0 -239.0 1533.0 -323.0Q1577.0 -407.0 1648.5 -467.0Q1720.0 -527.0 1789.0 -527.0L1789.0 -527.0Q1824.0 -527.0 1861.0 -481.5Q1898.0 -436.0 1898.0 -400.0L1898.0 -400.0Q1898.0 -374.0 1874.0 -374.0L1874.0 -374.0Q1862.0 -374.0 1841.0 -385.0Q1820.0 -396.0 1798.0 -396.0Q1776.0 -396.0 1735.5 -358.5Q1695.0 -321.0 1663.5 -268.5Q1632.0 -216.0 1632.0 -186.0Q1632.0 -156.0 1643.5 -147.0Q1655.0 -138.0 1699.5 -138.0Q1744.0 -138.0 1780.5 -146.0Q1817.0 -154.0 1834.5 -162.5Q1852.0 -171.0 1866.0 -171.0L1866.0 -171.0Q1894.0 -171.0 1894.0 -147.0L1894.0 -147.0Q1894.0 -103.0 1817.0 -57.5Q1740.0 -12.0 1663.0 -12.0L1663.0 -12.0Q1614.0 -12.0 1551.5 -66.5Q1489.0 -121.0 1489.0 -169.0M2119.0 -114.0Q2173.0 -138.0 2213.0 -211.0Q2253.0 -284.0 2253.0 -348.0Q2253.0 -412.0 2235.0 -436.0L2235.0 -436.0Q2192.0 -411.0 2149.5 -331.0Q2107.0 -251.0 2107.0 -190.5Q2107.0 -130.0 2119.0 -114.0L2119.0 -114.0M1973.0 -180.0Q1973.0 -305.0 2050.5 -417.0Q2128.0 -529.0 2204.0 -529.0Q2280.0 -529.0 2332.0 -475.5Q2384.0 -422.0 2384.0 -346.5Q2384.0 -271.0 2348.0 -193.0Q2312.0 -115.0 2247.0 -63.5Q2182.0 -12.0 2108.0 -12.0L2108.0 -12.0Q2053.0 -12.0 2013.0 -61.0Q1973.0 -110.0 1973.0 -180.0L1973.0 -180.0M3107.0 -528.0L3107.0 -528.0Q3146.0 -528.0 3172.0 -476.0Q3198.0 -424.0 3198.0 -381.0Q3198.0 -338.0 3181.5 -253.5Q3165.0 -169.0 3129.5 -90.5Q3094.0 -12.0 3053.0 -12.0L3053.0 -12.0Q3020.0 -12.0 3020.0 -57.0Q3020.0 -102.0 3046.0 -204.0Q3072.0 -306.0 3072.0 -338.0Q3072.0 -370.0 3062.0 -370.0L3062.0 -370.0Q3041.0 -370.0 3012.0 -324.0Q2983.0 -278.0 2942.5 -201.0Q2902.0 -124.0 2892.0 -102.0Q2882.0 -80.0 2875.5 -67.0Q2869.0 -54.0 2861.0 -40.0L2861.0 -40.0Q2829.0 13.0 2776.0 -40.0L2776.0 -40.0Q2749.0 -67.0 2749.0 -89.0L2749.0 -89.0Q2749.0 -93.0 2765.5 -165.5Q2782.0 -238.0 2782.0 -331.0L2782.0 -331.0Q2782.0 -370.0 2773.0 -370.0L2773.0 -370.0Q2761.0 -370.0 2745.0 -346.0Q2729.0 -322.0 2696.0 -259.0Q2663.0 -196.0 2639.0 -155.0L2639.0 -155.0Q2555.0 -12.0 2511.0 -12.0L2511.0 -12.0Q2489.0 -12.0 2456.5 -49.0Q2424.0 -86.0 2424.0 -105.5Q2424.0 -125.0 2446.5 -199.5Q2469.0 -274.0 2475.5 -358.0Q2482.0 -442.0 2487.5 -489.0Q2493.0 -536.0 2511.0 -536.0L2511.0 -536.0Q2549.0 -536.0 2584.5 -504.5Q2620.0 -473.0 2620.0 -447.0L2620.0 -447.0Q2620.0 -388.0 2577.0 -241.0L2577.0 -241.0Q2647.0 -408.0 2695.0 -467.0L2695.0 -467.0Q2746.0 -528.0 2793.0 -528.0L2793.0 -528.0Q2819.0 -528.0 2857.5 -480.0Q2896.0 -432.0 2896.0 -390.5Q2896.0 -349.0 2895.0 -318.0L2895.0 -318.0Q2926.0 -396.0 2989.0 -462.0Q3052.0 -528.0 3107.0 -528.0M3701.0 -341.0Q3701.0 -292.0 3634.5 -253.0Q3568.0 -214.0 3498.0 -214.0Q3428.0 -214.0 3383.0 -224.0L3383.0 -224.0Q3374.0 -197.0 3374.0 -170.0Q3374.0 -143.0 3383.0 -131.5Q3392.0 -120.0 3428.0 -120.0L3428.0 -120.0Q3503.0 -120.0 3556.5 -134.0Q3610.0 -148.0 3612.0 -148.0L3612.0 -148.0Q3653.0 -148.0 3653.0 -121.0L3653.0 -121.0Q3653.0 -82.0 3588.5 -47.0Q3524.0 -12.0 3439.5 -12.0Q3355.0 -12.0 3304.0 -65.0Q3253.0 -118.0 3253.0 -190.5Q3253.0 -263.0 3295.5 -342.0Q3338.0 -421.0 3402.0 -474.5Q3466.0 -528.0 3529.5 -528.0Q3593.0 -528.0 3647.0 -465.5Q3701.0 -403.0 3701.0 -341.0L3701.0 -341.0M3585.0 -357.0Q3585.0 -367.0 3564.0 -386.0Q3543.0 -405.0 3524.5 -405.0Q3506.0 -405.0 3477.0 -378.5Q3448.0 -352.0 3422.0 -310.0L3422.0 -310.0Q3431.0 -309.0 3448.0 -309.0L3448.0 -309.0Q3585.0 -309.0 3585.0 -357.0L3585.0 -357.0"

const CODEX_D =
  "M57.44197 27.41876c0.55309-1.42222 0.94815-3.31852 0.94815-5.7679 0-7.34815-6.00494-15.96049-16.11851-15.96049-0.47407 0-0.94815 0-1.50124 0.07901-2.68642-3.31852-6.79506-5.60988-11.45679-5.7679l-0.86913 0c-6.32099-0.07901-12.64198 3.00247-16.03951 10.58765-5.92593 1.2642-12.1679 6.4-12.40494 15.24939 0 3.95062 1.2642 7.58519 3.23951 10.74567-0.47407 1.50124-0.86914 3.08149-0.86914 5.29384 0 7.50617 5.45185 16.51358 16.19753 16.51357l1.8963-0.079c2.21235 2.68641 6.08395 5.76789 11.85185 5.76789l1.58025 0c5.21481-0.07901 11.37778-2.76543 14.22222-10.50864 6.71605-1.34321 12.56296-7.19013 12.64197-16.03951 0-3.55556-1.18518-7.11111-3.31851-10.11358z m-15.4074-17.06666c6.08395-0.15803 11.85185 4.66173 11.77284 11.14074 0 0.6321-0.07901 1.26419-0.15803 2.13333l-12.64197-7.50617c-0.79012-0.31605-1.81729-0.71111-1.81729 0.07901l-13.59013 7.74321 0-4.97778c0-0.55309 0.31605-0.86914 0.47407-0.86914l11.61482-6.47901c1.50124-0.71111 3.23951-1.2642 5.68889-1.26419z m-5.53087 18.88395l0 5.60987c0 0.71111-0.31605 0.94815-0.63209 1.10618l-4.89877 2.68642c-0.23704 0.07901-0.6321 0.23704-1.10617-0.07901l-5.05679-2.92346c-0.55309-0.31605-0.55309-0.55308-0.55309-1.18519l0-5.29382c0-0.86914 0.23704-0.94815 0.6321-1.18519l4.81975-2.76543c0.39506-0.31605 0.86914-0.23704 1.02716-0.07902l5.0568 3.00247c0.55309 0.39506 0.63209 0.31605 0.7111 1.10618z"

const GROK_D =
  "M9.27 15.29l7.978-5.897c.391-.29.95-.177 1.137.272.98 2.369.542 5.215-1.41 7.169-1.951 1.954-4.667 2.382-7.149 1.406l-2.711 1.257c3.889 2.661 8.611 2.003 11.562-.953 2.341-2.344 3.066-5.539 2.388-8.42l.006.007c-.983-4.232.242-5.924 2.75-9.383.06-.082.12-.164.179-.248l-3.301 3.305v-.01L9.267 15.292M7.623 16.723c-2.792-2.67-2.31-6.801.071-9.184 1.761-1.763 4.647-2.483 7.166-1.425l2.705-1.25a7.808 7.808 0 00-1.829-1A8.975 8.975 0 005.984 5.83c-2.533 2.536-3.33 6.436-1.962 9.764 1.022 2.487-.653 4.246-2.34 6.022-.599.63-1.199 1.259-1.682 1.925l7.62-6.815"

/**
 * Jolu 双环链扣品牌符号（提取自 Jolu 人物发卡与字标连环母题 Join + Loop）
 */
export const JoinLoopEmblem: React.FC<{
  size?: number
  frame?: number
  fps?: number
  glow?: boolean
}> = ({ size = 72, frame = 30, fps = 60, glow = true }) => {
  const lock = spring({ frame, fps, config: { damping: 14, stiffness: 160 } })
  const offset = interpolate(lock, [0, 1], [14, 0])
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      style={{
        overflow: "visible",
        filter: glow ? "drop-shadow(0 0 18px rgba(61, 214, 140, 0.42))" : undefined,
      }}
    >
      <g transform={`translate(${-offset}, ${offset * 0.4}) rotate(-28 34 38)`}>
        <rect
          x="14"
          y="24"
          width="34"
          height="22"
          rx="9"
          fill="none"
          stroke="#BDF5D7"
          strokeWidth="6.5"
        />
      </g>
      <g transform={`translate(${offset}, ${-offset * 0.4}) rotate(-28 48 44)`}>
        <rect
          x="32"
          y="33"
          width="34"
          height="22"
          rx="9"
          fill="none"
          stroke={JN.primary}
          strokeWidth="6.5"
        />
      </g>
    </svg>
  )
}

/**
 * Wordmark.tsx 同源矢量艺术字标（圆润微倾笔画 + 绿色闭环 o）
 */
export const WordmarkLogo: React.FC<{
  width?: number
  height?: number
  drawProgress?: number
  gradient?: boolean
  idSuffix?: string
}> = ({ width = 156, height = 63, drawProgress = 1, gradient = false, idSuffix = "main" }) => {
  const strokes = [
    { d: "M4 4h11v12c0 9-12 9-12 1", color: JN.text, start: 0.0, end: 0.35 },
    { d: "M29 10c-9 0-11 13-3 13 9 0 12-13 3-13z", color: JN.primary, start: 0.22, end: 0.6 },
    { d: "M44 3l-4 15q-1 6 5 4", color: JN.text, start: 0.45, end: 0.8 },
    { d: "M51 11l-2 7q-1 6 5 5 5-1 7-12m0 0l-2 10q0 3 4 1", color: JN.text, start: 0.65, end: 1.0 },
  ]
  const gradId = `jolu-wm-grad-${idSuffix}`
  return (
    <svg width={width} height={height} viewBox="0 0 67 27" fill="none" style={{ overflow: "visible" }}>
      {gradient && (
        <defs>
          <linearGradient id={gradId} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="67" y2="0">
            <stop offset="0" stopColor={JN.gradC} />
            <stop offset="1" stopColor={JN.gradD} />
          </linearGradient>
        </defs>
      )}
      {strokes.map((s, idx) => {
        const local = clamp01((drawProgress - s.start) / (s.end - s.start))
        if (local <= 0) return null
        return (
          <path
            key={idx}
            d={s.d}
            pathLength={1}
            stroke={gradient && idx !== 1 ? `url(#${gradId})` : s.color}
            strokeWidth={3.1}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={1}
            strokeDashoffset={1 - local}
          />
        )
      })}
    </svg>
  )
}

/**
 * 100% 复刻 frontend/startup.html + startup.css 的「welcome -> Jolu -> 图标」手写揭示动画
 */
export const StartupBrandReveal: React.FC<{
  frame: number
  fps: number
  scale?: number
}> = ({ frame, fps, scale = 1.65 }) => {
  // 0 -> 48f (0.80s): welcome 从左到右擦除揭示
  const wipeScale = interpolate(frame, [2, 50], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.42, 0, 0.22, 1),
  })
  const welcomeOpacity = interpolate(frame, [1, 8], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  })

  // 46f -> 78f: Jolu 四笔依次写出
  const wordmarkProgress = interpolate(frame, [46, 80], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  })

  // 74f+: Jolu 人物应用图标弹簧浮现
  const iconPop = spring({
    frame: Math.max(0, frame - 74),
    fps,
    config: { damping: 13, stiffness: 180 },
  })
  const iconOpacity = interpolate(frame, [74, 84], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  })

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: Math.round(32 * scale),
      }}
    >
      {/* welcome 手写擦除 */}
      <svg
        width={Math.round(230 * scale)}
        height={Math.round(54 * scale)}
        viewBox="28 -820 3685 845"
        style={{ overflow: "visible", opacity: welcomeOpacity }}
      >
        <defs>
          <linearGradient id="promo-welcome-grad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor={JN.gradA} />
            <stop offset="0.5" stopColor={JN.gradB} />
            <stop offset="1" stopColor={JN.gradC} />
          </linearGradient>
          <clipPath id="promo-welcome-wipe">
            <rect x="28" y="-820" width={Math.max(1, 3685 * wipeScale)} height="845" />
          </clipPath>
        </defs>
        <path clipPath="url(#promo-welcome-wipe)" fill="url(#promo-welcome-grad)" d={WELCOME_PATH_D} />
      </svg>

      {/* Jolu 四笔手写字标 */}
      <WordmarkLogo
        width={Math.round(112 * scale)}
        height={Math.round(46 * scale)}
        drawProgress={wordmarkProgress}
        gradient
        idSuffix="startup"
      />

      {/* Jolu 图标 */}
      <div
        style={{
          width: Math.round(98 * scale),
          height: Math.round(98 * scale),
          borderRadius: Math.round(24 * scale),
          opacity: iconOpacity,
          transform: `scale(${0.82 + 0.18 * iconPop})`,
          boxShadow: "0 18px 50px rgba(61, 214, 140, 0.28)",
          display: "grid",
          placeItems: "center",
        }}
      >
        <Img
          src={staticFile("brand/jolu-desktop-icon.png")}
          style={{ width: "100%", height: "100%", objectFit: "contain" }}
        />
      </div>
    </div>
  )
}

const LOGO_FILES: Record<string, string> = {
  claude: "logos/claude.svg",
  "claude-code": "logos/claude.svg",
  gemini: "logos/gemini.svg",
  antigravity: "logos/antigravity.svg",
  opencode: "logos/opencode-dark.svg",
  qoder: "logos/qoder-dark.svg",
  workbuddy: "logos/workbuddy.svg",
  zcode: "logos/zcode.png",
  croli: "logos/croli.png",
  deepseek: "logos/deepseek.svg",
  dsh: "logos/deepseek.svg",
  kimi: "logos/kimi-dark.svg",
  minimax: "logos/minimax.svg",
  openrouter: "logos/openrouter.svg",
  qwen: "logos/qwen.svg",
  trae: "logos/trae.svg",
  pi: "logos/pi.svg",
}

export const PlatformBadge: React.FC<{
  id: string
  size?: number
  bg?: boolean
}> = ({ id, size = 32, bg = true }) => {
  const key = id.toLowerCase()
  const boxStyle: React.CSSProperties = bg
    ? {
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.28),
        background: "rgba(255,255,255,0.06)",
        border: "1px solid rgba(255,255,255,0.09)",
        display: "grid",
        placeItems: "center",
        flexShrink: 0,
      }
    : {
        width: size,
        height: size,
        display: "grid",
        placeItems: "center",
        flexShrink: 0,
      }

  const inner = Math.round(size * (bg ? 0.64 : 0.92))

  if (key === "codex" || key === "openai") {
    return (
      <span style={boxStyle}>
        <svg width={inner} height={inner} viewBox="0 0 60.76 64.08">
          <path d={CODEX_D} fill="#F2F6F4" />
        </svg>
      </span>
    )
  }
  if (key === "grok" || key === "xai") {
    return (
      <span style={boxStyle}>
        <svg width={inner} height={inner} viewBox="0 0 24 24">
          <path d={GROK_D} fill="#F2F6F4" fillRule="evenodd" />
        </svg>
      </span>
    )
  }
  if (key === "ollama") {
    return (
      <span style={boxStyle}>
        <svg width={inner} height={inner} viewBox="0 0 24 24" fill="none" stroke="#F2F6F4" strokeWidth="2">
          <circle cx="12" cy="13" r="7" />
          <path d="M8.5 7.5C8 4.5 9.2 3 10.5 3.5M15.5 7.5C16 4.5 14.8 3 13.5 3.5" strokeLinecap="round" />
          <circle cx="9.6" cy="12.5" r="1" fill="#F2F6F4" />
          <circle cx="14.4" cy="12.5" r="1" fill="#F2F6F4" />
        </svg>
      </span>
    )
  }
  if (key === "custom" || key === "apikey") {
    return (
      <span
        style={{
          ...boxStyle,
          background: JN.primarySoft,
          borderColor: "rgba(61,214,140,0.35)",
          color: JN.primaryInk,
          fontFamily: JN.fontMono,
          fontWeight: 800,
          fontSize: Math.round(size * 0.36),
        }}
      >
        {"</>"}
      </span>
    )
  }

  const file = LOGO_FILES[key]
  if (file) {
    return (
      <span style={boxStyle}>
        <Img src={staticFile(file)} style={{ width: inner, height: inner, objectFit: "contain" }} />
      </span>
    )
  }

  return (
    <span
      style={{
        ...boxStyle,
        background: "rgba(124, 178, 245, 0.14)",
        color: JN.info,
        fontWeight: 800,
        fontSize: Math.round(size * 0.44),
      }}
    >
      {id.slice(0, 1).toUpperCase()}
    </span>
  )
}
