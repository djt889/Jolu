import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { Config } from "@remotion/cli/config"

function resolveLocalBrowser(): string | null {
  if (process.env.JOLU_CHROME && fs.existsSync(process.env.JOLU_CHROME)) {
    return process.env.JOLU_CHROME
  }
  const pwRoot = path.join(
    process.env.LOCALAPPDATA ?? path.join(os.homedir(), "AppData", "Local"),
    "ms-playwright",
  )
  if (fs.existsSync(pwRoot)) {
    const version = (name: string) => Number(name.split("-").pop()) || 0
    const dirs = fs
      .readdirSync(pwRoot)
      .filter((name) => name.startsWith("chromium"))
      .sort((a, b) => version(b) - version(a))
    const candidates = [
      ...dirs.map((d) => path.join(pwRoot, d, "chrome-headless-shell-win64", "chrome-headless-shell.exe")),
      ...dirs.map((d) => path.join(pwRoot, d, "chrome-win64", "chrome.exe")),
    ]
    const hit = candidates.find((f) => fs.existsSync(f))
    if (hit) return hit
  }
  const sys = [
    String.raw`C:\Program Files\Google\Chrome\Application\chrome.exe`,
    String.raw`C:\Program Files (x86)\Google\Chrome\Application\chrome.exe`,
    String.raw`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`,
    String.raw`C:\Program Files\Microsoft\Edge\Application\msedge.exe`,
  ].find((f) => fs.existsSync(f))
  return sys ?? null
}

const localBrowser = resolveLocalBrowser()
if (localBrowser) {
  Config.setBrowserExecutable(localBrowser)
}

Config.setVideoImageFormat("jpeg")
Config.setJpegQuality(92)
Config.setOverwriteOutput(true)
Config.setPixelFormat("yuv420p")
Config.setCodec("h264")
