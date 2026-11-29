import { PLATFORMS } from "./platforms.ts"
import type { Connection, PlatformId } from "../types.ts"

export interface IslandConnectionOption {
  id: string
  platformId: PlatformId
  platformName: string
  name: string
  kind: "auth" | "api"
  kindLabel: "Auth" | "API"
  connected: boolean
  statusLabel: string | null
  title: string
}

const PLATFORM_INDEX = new Map<string, number>(PLATFORMS.map((p, index) => [p.id, index]))
const PLATFORM_NAME = new Map<string, string>(PLATFORMS.map((p) => [p.id, p.name]))

/**
 * 灵动岛展开态连接抽屉与托盘「切换连接」共用的全平台账号清单。
 *
 * 取消旧版写死 `Claude / Codex（未配置）` 占位行的做法：
 * - 覆盖所有已录入平台（Zcode、Claude、Codex、Gemini、Kimi、Qwen、Custom 等）；
 * - 可用连接优先，按平台目录顺序稳定排列，同平台内 Auth 优先于 API。
 */
export function buildIslandConnectionOptions(connections: readonly Connection[]): IslandConnectionOption[] {
  const sorted = [...connections].sort((a, b) => {
    const aOk = a.status === "connected" ? 0 : 1
    const bOk = b.status === "connected" ? 0 : 1
    if (aOk !== bOk) return aOk - bOk
    const aOrder = PLATFORM_INDEX.get(a.platformId) ?? 999
    const bOrder = PLATFORM_INDEX.get(b.platformId) ?? 999
    if (aOrder !== bOrder) return aOrder - bOrder
    if (a.kind !== b.kind) return a.kind === "auth" ? -1 : 1
    return a.name.localeCompare(b.name, "zh-CN")
  })

  return sorted.map((c) => {
    const platformName = PLATFORM_NAME.get(c.platformId) ?? c.platformId
    const connected = c.status === "connected"
    const kindLabel: "Auth" | "API" = c.kind === "auth" ? "Auth" : "API"
    const statusLabel =
      c.status === "connected"
        ? null
        : c.status === "expired"
          ? "已过期"
          : c.status === "paused"
            ? "已暂停"
            : "异常"
    const displayName = c.name.trim() || platformName
    const title = displayName.toLowerCase().includes(platformName.toLowerCase())
      ? displayName
      : `${platformName} · ${displayName}`

    return {
      id: c.id,
      platformId: c.platformId,
      platformName,
      name: displayName,
      kind: c.kind,
      kindLabel,
      connected,
      statusLabel,
      title,
    }
  })
}
