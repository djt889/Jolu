import { Easing, interpolate } from "remotion"

/**
 * Jolu R1 / R2 深色主题设计令牌（严格对齐 frontend/src/theme/tokens.css 与 docs/specs/2026-11-24-island-rendering-tech.md）
 */
export const JN = {
  stage: "#0B0E0D",
  obsidian: "#090C0B",
  surface: "#151917",
  surfaceElevated: "#191F1C",
  well: "#1C211F",
  line: "#252B28",
  rimTop: "rgba(255, 255, 255, 0.09)",
  rimSoft: "rgba(255, 255, 255, 0.05)",
  text: "#ECF1EE",
  text2: "#9CA6A1",
  text3: "#6A746F",
  track: "#262D2A",

  primary: "#3DD68C",
  primaryHover: "#5BE0A0",
  primaryInk: "#7BE3AD",
  primarySoft: "#163423",
  primaryWash: "#112319",
  onPrimary: "#03150B",

  cyan: "#5AC8FA",
  cyanSoft: "#112936",
  info: "#7CB2F5",
  infoBlue: "#3987E5",
  infoSoft: "#16263B",
  warning: "#F5B83D",
  warningSoft: "#3A2C12",
  danger: "#FF6B6F",
  dangerSoft: "#3A1A1C",
  violet: "#9085E9",
  orangeViz: "#D95926",

  // 启动页手写品牌渐变（深色主题提亮版）
  gradA: "#3DDC97",
  gradB: "#34E0BF",
  gradC: "#5AD4F0",
  gradD: "#7AA7FF",

  fontSans: '"Inter", "Noto Sans SC VF", "Microsoft YaHei UI", "Microsoft YaHei", sans-serif',
  fontMono: '"JetBrains Mono", "Noto Sans SC VF", monospace',
} as const

export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v))
}

export function rangeProgress(frame: number, start: number, duration: number): number {
  if (duration <= 0) return frame >= start ? 1 : 0
  return interpolate(frame, [start, start + duration], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  })
}

export function smoothStep(frame: number, start: number, end: number): number {
  if (end <= start) return frame >= end ? 1 : 0
  return interpolate(frame, [start, end], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  })
}

/** 按自然标点切分旁白字幕，并根据字数比例分配每句起止帧 */
export function splitCaptionSegments(
  text: string,
  voiceStartFrame: number,
  voiceDurationFrames: number,
): { text: string; from: number; to: number }[] {
  const rawParts = text
    .split(/(?<=[。！？；——])|(?<=，)(?=.{10,})/g)
    .map((s) => s.trim().replace(/^[，、；——]+|[——]+$/g, ""))
    .filter(Boolean)

  const parts = rawParts.length > 0 ? rawParts : [text]
  const weights = parts.map((p) => Math.max(4, p.length))
  const totalWeight = weights.reduce((a, b) => a + b, 0)

  let acc = 0
  return parts.map((part, idx) => {
    const from = voiceStartFrame + Math.round((acc / totalWeight) * voiceDurationFrames)
    acc += weights[idx]
    const to =
      idx === parts.length - 1
        ? voiceStartFrame + voiceDurationFrames + 14
        : voiceStartFrame + Math.round((acc / totalWeight) * voiceDurationFrames)
    return { text: part, from, to }
  })
}
