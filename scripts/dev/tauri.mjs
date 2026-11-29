// pnpm tauri 的入口：dev 时从 5173 起找空闲端口并清理占用本仓库调试可执行文件的旧进程；其他子命令原样转发
import { execFileSync, spawn } from "node:child_process"
import { createRequire } from "node:module"
import net from "node:net"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

const BASE_PORT = 5173
const MAX_PORT = 65535
// Vite 监听 localhost，可能落在 ::1 或 127.0.0.1，两个都要空闲才算可用
const HOSTS = ["127.0.0.1", "::1"]
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..")

function canListen(port, host) {
  return new Promise((resolve) => {
    const server = net.createServer()
    server.once("error", (error) => resolve(error.code === "EADDRNOTAVAIL" || error.code === "EAFNOSUPPORT"))
    server.once("listening", () => server.close(() => resolve(true)))
    server.listen({ port, host, exclusive: true })
  })
}

export async function findFreePort(start = BASE_PORT) {
  for (let port = start; port <= MAX_PORT; port++) {
    const results = await Promise.all(HOSTS.map((host) => canListen(port, host)))
    if (results.every(Boolean)) return port
  }
  throw new Error(`${start}-${MAX_PORT} 之间没有可用端口`)
}

export function resolveDevExePath(repoRoot = REPO_ROOT, profile = "debug", env = process.env) {
  const targetDir = env.CARGO_TARGET_DIR
    ? path.resolve(repoRoot, env.CARGO_TARGET_DIR)
    : path.join(repoRoot, "backend", "target")
  return path.resolve(targetDir, profile, "jolu.exe")
}

export function selectMatchingPids(rows, targetExePath, selfPid = process.pid) {
  const list = Array.isArray(rows) ? rows : rows ? [rows] : []
  const expected = path.win32.normalize(targetExePath).toLowerCase()
  const pids = []
  for (const row of list) {
    const pid = Number(row?.ProcessId)
    const exe = typeof row?.ExecutablePath === "string" ? path.win32.normalize(row.ExecutablePath).toLowerCase() : ""
    if (Number.isInteger(pid) && pid > 0 && pid !== selfPid && exe === expected) {
      pids.push(pid)
    }
  }
  return pids
}

function queryRunningJoluProcesses() {
  try {
    const out = execFileSync(
      "powershell.exe",
      [
        "-NoProfile",
        "-Command",
        "Get-CimInstance Win32_Process -Filter \"Name='jolu.exe'\" | Select-Object ProcessId, ExecutablePath | ConvertTo-Json -Compress",
      ],
      { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
    ).trim()
    if (!out) return []
    return JSON.parse(out)
  } catch {
    return []
  }
}

export async function releaseLockedDevBinary(exePath) {
  if (process.platform !== "win32") return []
  const pids = selectMatchingPids(queryRunningJoluProcesses(), exePath)
  if (pids.length === 0) return []
  for (const pid of pids) {
    try {
      execFileSync("taskkill.exe", ["/PID", String(pid), "/T", "/F"], { stdio: "ignore" })
    } catch { /* 进程可能刚退出 */ }
  }
  for (let i = 0; i < 20; i++) {
    if (selectMatchingPids(queryRunningJoluProcesses(), exePath).length === 0) break
    await new Promise((resolve) => setTimeout(resolve, 150))
  }
  return pids
}

async function main() {
  const args = process.argv.slice(2)
  if (args[0] === "dev") {
    const profile = args.includes("--release") ? "release" : "debug"
    const exePath = resolveDevExePath(REPO_ROOT, profile)
    const stopped = await releaseLockedDevBinary(exePath)
    if (stopped.length > 0) {
      console.log(`已结束占用 ${path.relative(REPO_ROOT, exePath)} 的旧开发进程（PID: ${stopped.join(", ")}）`)
    }
    const port = await findFreePort()
    if (port !== BASE_PORT) console.log(`端口 ${BASE_PORT} 已被占用，改用 ${port}`)
    const config = {
      build: {
        devUrl: `http://localhost:${port}`,
        beforeDevCommand: `pnpm --dir frontend dev --port ${port} --strictPort`,
      },
    }
    args.splice(1, 0, "--config", JSON.stringify(config))
  }
  const cli = createRequire(import.meta.url).resolve("@tauri-apps/cli/tauri.js")
  const child = spawn(process.execPath, [cli, ...args], { stdio: "inherit" })
  child.on("exit", (code, signal) => process.exit(signal ? 1 : (code ?? 0)))
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main()
