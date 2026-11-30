/**
 * 一次性打包并批量导出 S01..S10 代表关键帧 PNG 到 output/promo-video/remotion-stills/，供视觉验收。
 */
import fs from "node:fs"
import { createRequire } from "node:module"
import os from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"

const here = path.dirname(fileURLToPath(import.meta.url))
const remotionRoot = path.resolve(here, "..")
const repoRoot = path.resolve(remotionRoot, "..", "..", "..")
const outDir = path.join(repoRoot, "output", "promo-video", "remotion-stills")
fs.mkdirSync(outDir, { recursive: true })

const reqFromCli = createRequire(
  createRequire(path.join(remotionRoot, "package.json")).resolve("@remotion/cli/package.json"),
)
const { bundle } = reqFromCli("@remotion/bundler")
const { renderStill, selectComposition } = reqFromCli("@remotion/renderer")

function resolveLocalBrowser() {
  if (process.env.JOLU_CHROME && fs.existsSync(process.env.JOLU_CHROME)) return process.env.JOLU_CHROME
  const pwRoot = path.join(process.env.LOCALAPPDATA ?? path.join(os.homedir(), "AppData", "Local"), "ms-playwright")
  if (fs.existsSync(pwRoot)) {
    const version = (name) => Number(name.split("-").pop()) || 0
    const dirs = fs.readdirSync(pwRoot).filter((n) => n.startsWith("chromium")).sort((a, b) => version(b) - version(a))
    const candidates = [
      ...dirs.map((d) => path.join(pwRoot, d, "chrome-headless-shell-win64", "chrome-headless-shell.exe")),
      ...dirs.map((d) => path.join(pwRoot, d, "chrome-win64", "chrome.exe")),
    ]
    const hit = candidates.find((f) => fs.existsSync(f))
    if (hit) return hit
  }
  return [
    String.raw`C:\Program Files\Google\Chrome\Application\chrome.exe`,
    String.raw`C:\Program Files (x86)\Google\Chrome\Application\chrome.exe`,
    String.raw`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`,
    String.raw`C:\Program Files\Microsoft\Edge\Application\msedge.exe`,
  ].find((f) => fs.existsSync(f)) ?? null
}

const browserExecutable = resolveLocalBrowser()
console.log("[stills] Bundling Remotion project (browser:", browserExecutable ?? "auto", ")...")

const serveUrl = await bundle({
  entryPoint: path.join(remotionRoot, "src", "index.ts"),
  publicDir: path.join(remotionRoot, "public"),
})

const comp = await selectComposition({
  serveUrl,
  id: "JoluPromo",
  browserExecutable,
})

// 从生成的 voiceManifest 读取每幕起始帧并截取每幕高潮帧
const manifestSrc = fs.readFileSync(path.join(remotionRoot, "src", "generated", "voiceManifest.ts"), "utf8")
const jsonMatch = manifestSrc.match(/SCENE_TIMELINE[^=]*=\s*(\[[\s\S]*\])\s*as const/)
const timeline = JSON.parse(jsonMatch[1])

const offsets = {
  S01: 240,
  S02: 165,
  S03: 540,
  S04: 1120,
  S05: 760,
  S06: 620,
  S07: 580,
  S08: 310,
  S09: 510,
  S10: 170,
}

for (const scene of timeline) {
  const localFrame = Math.min(offsets[scene.id] ?? 120, scene.durationInFrames - 20)
  const globalFrame = scene.startFrame + localFrame
  const output = path.join(outDir, `${scene.id}.png`)
  await renderStill({
    composition: comp,
    serveUrl,
    output,
    frame: globalFrame,
    browserExecutable,
  })
  console.log(`[stills] OK ${scene.id} (frame ${globalFrame}) -> ${path.relative(repoRoot, output)}`)
}
