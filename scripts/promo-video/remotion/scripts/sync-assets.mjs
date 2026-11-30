/**
 * 同步宣传片构建所需的静态资源到 `public/`，并从 `output/promo-video/voice/manifest.json`
 * 生成强类型时间轴配置 `src/generated/voiceManifest.ts`。
 *
 * 所有复制到 `public/` 的二进制资源均被 `.gitignore` 忽略，不污染版本库。
 */
import { spawnSync } from "node:child_process"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const here = path.dirname(fileURLToPath(import.meta.url))
const remotionRoot = path.resolve(here, "..")
const repoRoot = path.resolve(remotionRoot, "..", "..", "..")
const publicDir = path.join(remotionRoot, "public")

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true })
}

function copyIfExists(src, dest) {
  if (!fs.existsSync(src)) return false
  ensureDir(path.dirname(dest))
  fs.copyFileSync(src, dest)
  return true
}

function copyDirFlat(srcDir, destDir) {
  if (!fs.existsSync(srcDir)) return 0
  ensureDir(destDir)
  let count = 0
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    if (entry.isFile()) {
      fs.copyFileSync(path.join(srcDir, entry.name), path.join(destDir, entry.name))
      count += 1
    }
  }
  return count
}

// 1. 品牌与字体
copyIfExists(path.join(repoRoot, "frontend", "public", "app-icon.png"), path.join(publicDir, "brand", "app-icon.png"))
copyIfExists(path.join(repoRoot, "docs", "logo", "jolu-desktop-icon.png"), path.join(publicDir, "brand", "jolu-desktop-icon.png"))
copyIfExists(path.join(repoRoot, "docs", "logo", "jolu-character-avatar.png"), path.join(publicDir, "brand", "jolu-character-avatar.png"))
copyIfExists(path.join(repoRoot, "frontend", "public", "fonts", "Inter-Variable.woff2"), path.join(publicDir, "fonts", "Inter-Variable.woff2"))
copyIfExists(path.join(repoRoot, "frontend", "public", "fonts", "JetBrainsMono-Variable.woff2"), path.join(publicDir, "fonts", "JetBrainsMono-Variable.woff2"))

const cjkCandidates = [
  process.env.JOLU_CJK_FONT,
  path.join(process.env.WINDIR ?? "C:\\Windows", "Fonts", "NotoSansSC-VF.ttf"),
  path.join(process.env.LOCALAPPDATA ?? "", "Microsoft", "Windows", "Fonts", "NotoSansSC-VF.ttf"),
].filter(Boolean)
const cjkHit = cjkCandidates.find((f) => fs.existsSync(f))
const hasCjkFont = Boolean(cjkHit && copyIfExists(cjkHit, path.join(publicDir, "fonts", "NotoSansSC-VF.ttf")))

// 2. 平台与工具官方标识 + README 预览截图（仅演示数据）
const platformCount = copyDirFlat(path.join(repoRoot, "frontend", "src", "assets", "platforms"), path.join(publicDir, "logos"))
const agentLogoCount = copyDirFlat(path.join(repoRoot, "frontend", "src", "assets", "agents"), path.join(publicDir, "logos"))
const shotCount = copyDirFlat(path.join(repoRoot, "docs", "assets", "readme"), path.join(publicDir, "shots"))

// 3. 十幕人声 MP3 与时间轴清单
const voiceSrcDir = path.join(repoRoot, "output", "promo-video", "voice")
const voiceDestDir = path.join(publicDir, "voice")
const voiceCount = copyDirFlat(voiceSrcDir, voiceDestDir)

const manifestPath = path.join(voiceSrcDir, "manifest.json")
const FPS = 60
const GAP_FRAMES = 24 // 0.40s 幕间气口
const LEAD_IN_FRAMES = 18 // 0.30s 起片缓冲
const S02_INTRO_EXTRA_FRAMES = 84 // S02 手写 welcome -> Jolu 先演 1.4s 再进人声
const TAIL_OUT_FRAMES = 96 // S10 结尾留 1.6s 品牌余韵

let rawScenes = [
  { id: "S01", title: "痛点直击", file: "S01.mp3", duration_sec: 8.202, text: "同时用着好几个 AI 编程工具，查额度、切账号、配 MCP、盯着任务别中断——琐事比写代码还多。" },
  { id: "S02", title: "品牌亮相", file: "S02.mp3", duration_sec: 4.18, text: "这是 Jolu，把桌面上的 AI 编程工具，真正管在一处。" },
  { id: "S03", title: "双形态与实时脉搏", file: "S03.mp3", duration_sec: 14.55, text: "不用再切网页。灵动岛常驻桌面，经典卡片与黑曜石胶囊一键切换——剩余额度、重置倒计时和会话增量实时跳动，支持智能跟随当前活跃账号，也能开出最多 8 个分身同时盯盘。" },
  { id: "S04", title: "会互动的小机器人与事件小剧场", file: "S04.mp3", duration_sec: 20.375, text: "它不只是一块状态条，更像桌面的小搭档。小机器人会跟着鼠标和窗口转头，戳一戳有反应，长按呼出快捷动作栏，拖到屏幕边自动收起。所有小道具都由真实事件触发——上下文吃撑了举餐具提醒压缩，缓存省钱亮存钱罐，深夜写代码默默陪你端杯咖啡。" },
  { id: "S05", title: "统一账号池 + 14 个工具一键接入 + 跨协议转发", file: "S05.mp3", duration_sec: 17.946, text: "所有官方订阅、官方 Key 和第三方 Key，全部收进一个本机模型路由。14 个主流 AI 编程工具拨一下开关即可接入，断开自动逐键还原。哪怕只提供 Chat 接口的第三方模型，也能经 Jolu 自动转换协议，直接跑进 Claude Code 和 Codex。" },
  { id: "S06", title: "厂商模型池轮替 + 智能路由分组", file: "S06.mp3", duration_sec: 19.226, text: "同一厂商的多个账号和 Key 会自动合成模型池，主用额度耗尽或限流，下一把 Key 毫秒级无缝顶上。你还可以把不同厂商编进路由分组，按剩余额度、轮转甚至任务难易自动分流——难题走主力、轻活省成本，灵动岛实时告诉你流量去了哪。" },
  { id: "S07", title: "上下文透明拆解 + 本机隐私脱敏", file: "S07.mp3", duration_sec: 15.046, text: "每次请求的上下文花在哪、缓存命中多少，逐项拆解一目了然。开启隐私脱敏后，密钥与个人信息离开本机前自动替换成同格式假值，回复到达再还原，替换表只在内存里，绝不落盘。" },
  { id: "S08", title: "额度用完自动等待续跑", file: "S08.mp3", duration_sec: 7.758, text: "重活交给自动化任务，跑一半没额度也不白跑——保留全部修改，静等重置后从原会话自动续上。" },
  { id: "S09", title: "Skills / MCP 汇聚 + 礼券签到与本地沉淀", file: "S09.mp3", duration_sec: 13.348, text: "Skills 和 MCP 一处配置同步 8 个工具，支持网关汇聚与单工具屏蔽；每日福利礼券支持自动签到，所有用量和会话都在本地 SQLite 沉淀，随时搜索或压缩交接。" },
  { id: "S10", title: "收尾 CTA", file: "S10.mp3", duration_sec: 6.374, text: "本地优先、开箱即用。现在就去 GitHub 搜索 Jolu，把你的 AI 编程工具管在一处。" },
]

if (fs.existsSync(manifestPath)) {
  const parsed = JSON.parse(fs.readFileSync(manifestPath, "utf8"))
  if (Array.isArray(parsed.scenes) && parsed.scenes.length === 10) {
    rawScenes = parsed.scenes
  }
}

let cursor = 0
const timeline = rawScenes.map((scene, index) => {
  const voiceFrames = Math.ceil(scene.duration_sec * FPS)
  const voiceDelayFrames = index === 0 ? LEAD_IN_FRAMES : scene.id === "S02" ? S02_INTRO_EXTRA_FRAMES : 12
  const tailFrames = index === rawScenes.length - 1 ? TAIL_OUT_FRAMES : GAP_FRAMES
  const durationInFrames = voiceDelayFrames + voiceFrames + tailFrames
  const hasVoiceFile = fs.existsSync(path.join(voiceDestDir, scene.file))
  const entry = {
    id: scene.id,
    title: scene.title,
    file: `voice/${scene.file}`,
    hasVoiceFile,
    text: scene.text,
    voiceSec: scene.duration_sec,
    startFrame: cursor,
    durationInFrames,
    voiceDelayFrames,
    voiceFrames,
  }
  cursor += durationInFrames
  return entry
})

const totalFrames = cursor
const totalSeconds = Number((totalFrames / FPS).toFixed(2))

// 4. 合成无版权轻科技氛围配乐与转场音效（若不存在或时长变化则自动生成）
const bgmPath = path.join(publicDir, "audio", "bgm.wav")
ensureDir(path.dirname(bgmPath))
const s01EndSec = Number((timeline[0].durationInFrames / FPS).toFixed(3))
const pyRes = spawnSync(
  "python",
  [path.join(here, "synth-bgm.py"), bgmPath, String(totalSeconds), String(s01EndSec)],
  { encoding: "utf8" },
)
const hasBgm = pyRes.status === 0 && fs.existsSync(bgmPath)
if (pyRes.status !== 0) {
  console.warn("[sync-assets] 跳过氛围配乐合成：", pyRes.stderr || pyRes.stdout)
}

const genDir = path.join(remotionRoot, "src", "generated")
ensureDir(genDir)
const genTs = `// Auto-generated by scripts/sync-assets.mjs — DO NOT EDIT MANUALLY
export const VIDEO_FPS = ${FPS} as const
export const VIDEO_WIDTH = 1920 as const
export const VIDEO_HEIGHT = 1080 as const
export const TOTAL_FRAMES = ${totalFrames} as const
export const HAS_CJK_VF = ${hasCjkFont} as const
export const HAS_BGM = ${hasBgm} as const

export interface SceneTiming {
  id: "S01" | "S02" | "S03" | "S04" | "S05" | "S06" | "S07" | "S08" | "S09" | "S10"
  title: string
  file: string
  hasVoiceFile: boolean
  text: string
  voiceSec: number
  startFrame: number
  durationInFrames: number
  voiceDelayFrames: number
  voiceFrames: number
}

export const SCENE_TIMELINE: readonly SceneTiming[] = ${JSON.stringify(timeline, null, 2)} as const
`
fs.writeFileSync(path.join(genDir, "voiceManifest.ts"), genTs, "utf8")

console.log(
  `[sync-assets] 已同步：人声 ${voiceCount} 项 · 图标 ${platformCount + agentLogoCount} 项 · 预览图 ${shotCount} 项 · BGM=${hasBgm} · 总帧数 ${totalFrames} (${totalSeconds}s @ ${FPS}fps)`,
)
