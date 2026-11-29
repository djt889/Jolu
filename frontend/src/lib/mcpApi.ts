import { invoke } from "@tauri-apps/api/core"
import { isTauri } from "./api"
import {
  demoMcpDelete,
  demoMcpImportApply,
  demoMcpImportScan,
  demoMcpOverview,
  demoMcpPreviewDiff,
  demoMcpResolveTarget,
  demoMcpSave,
  demoMcpSetEnabled,
} from "@/mock/mcp"

export type McpTransport = "stdio" | "http" | "sse"

export interface McpDiffLineDto {
  op: "+" | "-" | " " | "…"
  text: string
}

export interface McpFileDiffDto {
  path: string
  existed: boolean
  keys: number
  lines: McpDiffLineDto[]
}

export interface McpAgentMetaDto {
  id: string
  label: string
  config_path: string
  config_present: boolean
  supports_env_refs: boolean
  supports_sse: boolean
  note: string | null
}

export interface McpTargetViewDto {
  agent: string
  selected: boolean
  status:
    | "synced"
    | "pending"
    | "pending_remove"
    | "user_modified"
    | "foreign_conflict"
    | "incompatible"
    | "disabled_preserved"
    | "unselected"
    | "error"
  detail: string | null
  path: string
  env_ref_blocked: boolean
  transport_blocked: boolean
}

export interface McpServerViewDto {
  name: string
  transport: McpTransport
  command: string
  args: string[]
  cwd: string
  env: Record<string, string>
  url: string
  headers: Record<string, string>
  enabled: boolean
  note: string
  source: string
  updated_ms: number
  builtin: boolean
  uses_env_refs: boolean
  targets: McpTargetViewDto[]
  synced_count: number
  attention_count: number
}

export interface McpOverviewDto {
  servers: McpServerViewDto[]
  agents: McpAgentMetaDto[]
  backup_dir: string
}

export interface McpServerInputDto {
  name: string
  transport: McpTransport
  command: string
  args: string[]
  cwd: string
  env: Record<string, string>
  url: string
  headers: Record<string, string>
  enabled: boolean
  note: string
  targets: string[]
  force_agents?: string[]
}

export interface McpAgentDiffDto {
  agent: string
  action: string
  reason: string | null
  diff: McpFileDiffDto | null
}

export interface McpDiffPlanDto {
  server_name: string
  changes: McpAgentDiffDto[]
  skipped: McpAgentDiffDto[]
  write_count: number
}

export interface McpAgentOutcomeDto {
  agent: string
  status: string
  message: string | null
}

export interface McpSyncOutcomeDto {
  server: McpServerViewDto
  outcomes: McpAgentOutcomeDto[]
}

export interface McpImportSourceDto {
  agent: string
  path: string
  ownership: string
}

export interface McpImportCandidateDto {
  id: string
  name: string
  transport: McpTransport
  command: string
  args: string[]
  cwd: string
  url: string
  env_refs: Record<string, string>
  header_refs: Record<string, string>
  plaintext_env_keys: string[]
  plaintext_header_keys: string[]
  sources: McpImportSourceDto[]
  status: "new" | "merged" | "exists_same" | "conflict" | "plaintext"
  conflict_reason: string | null
  already_in_library: boolean
}

export interface McpImportPreviewDto {
  candidates: McpImportCandidateDto[]
  failures: [string, string][]
  scanned_agents: number
}

export interface McpImportChoiceDto {
  candidate_id: string
  target_name?: string | null
  convert_secrets_to_env_refs: boolean
}

export interface McpImportOutcomeDto {
  imported: string[]
  skipped: [string, string][]
}

export const mcpApi = {
  overview: (): Promise<McpOverviewDto> =>
    isTauri ? invoke<McpOverviewDto>("mcp_overview") : Promise.resolve(demoMcpOverview()),

  previewDiff: (input: McpServerInputDto): Promise<McpDiffPlanDto> =>
    isTauri ? invoke<McpDiffPlanDto>("mcp_preview_diff", { input }) : Promise.resolve(demoMcpPreviewDiff(input)),

  save: (input: McpServerInputDto): Promise<McpSyncOutcomeDto> =>
    isTauri ? invoke<McpSyncOutcomeDto>("mcp_save", { input }) : Promise.resolve(demoMcpSave(input)),

  setEnabled: (name: string, enabled: boolean): Promise<McpSyncOutcomeDto> =>
    isTauri ? invoke<McpSyncOutcomeDto>("mcp_set_enabled", { name, enabled }) : Promise.resolve(demoMcpSetEnabled(name, enabled)),

  remove: (name: string): Promise<McpAgentOutcomeDto[]> =>
    isTauri ? invoke<McpAgentOutcomeDto[]>("mcp_delete", { name }) : Promise.resolve(demoMcpDelete(name)),

  resolveTarget: (name: string, agent: string, action: "overwrite" | "release"): Promise<McpSyncOutcomeDto> =>
    isTauri
      ? invoke<McpSyncOutcomeDto>("mcp_resolve_target", { name, agent, action })
      : Promise.resolve(demoMcpResolveTarget(name, agent, action)),

  importScan: (): Promise<McpImportPreviewDto> =>
    isTauri ? invoke<McpImportPreviewDto>("mcp_import_scan") : Promise.resolve(demoMcpImportScan()),

  importApply: (choices: McpImportChoiceDto[]): Promise<McpImportOutcomeDto> =>
    isTauri
      ? invoke<McpImportOutcomeDto>("mcp_import_apply", { choices })
      : Promise.resolve(demoMcpImportApply(choices)),
}
