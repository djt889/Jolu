use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};

use crate::gateway::wiring_diff::FileDiff;

pub const MCP_AGENTS: &[&str] = &[
    "claude-code",
    "codex",
    "gemini",
    "opencode",
    "zcode",
    "qoder",
    "qoder-cn",
    "workbuddy",
];

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum McpTransport {
    Stdio,
    Http,
    Sse,
}

impl McpTransport {
    pub fn as_str(self) -> &'static str {
        match self {
            McpTransport::Stdio => "stdio",
            McpTransport::Http => "http",
            McpTransport::Sse => "sse",
        }
    }

    pub fn parse(value: &str) -> Result<Self, String> {
        match value.trim().to_ascii_lowercase().as_str() {
            "stdio" => Ok(McpTransport::Stdio),
            "http" => Ok(McpTransport::Http),
            "sse" => Ok(McpTransport::Sse),
            other => Err(format!("不支持的 MCP 传输方式：{other}")),
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct McpServerRecord {
    pub name: String,
    pub transport: McpTransport,
    pub command: String,
    pub args: Vec<String>,
    pub cwd: String,
    pub env: BTreeMap<String, String>,
    pub url: String,
    pub headers: BTreeMap<String, String>,
    pub enabled: bool,
    pub note: String,
    pub source: String,
    pub updated_ms: i64,
}

#[derive(Debug, Clone, Deserialize)]
pub struct McpServerInput {
    pub name: String,
    pub transport: McpTransport,
    #[serde(default)]
    pub command: String,
    #[serde(default)]
    pub args: Vec<String>,
    #[serde(default)]
    pub cwd: String,
    #[serde(default)]
    pub env: BTreeMap<String, String>,
    #[serde(default)]
    pub url: String,
    #[serde(default)]
    pub headers: BTreeMap<String, String>,
    #[serde(default = "default_true")]
    pub enabled: bool,
    #[serde(default)]
    pub note: String,
    #[serde(default)]
    pub targets: Vec<String>,
    #[serde(default)]
    pub force_agents: Vec<String>,
}

fn default_true() -> bool {
    true
}

#[derive(Debug, Clone, Serialize)]
pub struct McpAgentMeta {
    pub id: String,
    pub label: String,
    pub config_path: String,
    pub config_present: bool,
    pub supports_env_refs: bool,
    pub supports_sse: bool,
    pub note: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct McpTargetView {
    pub agent: String,
    pub selected: bool,
    pub status: String,
    pub detail: Option<String>,
    pub path: String,
    pub env_ref_blocked: bool,
    pub transport_blocked: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct McpServerView {
    #[serde(flatten)]
    pub server: McpServerRecord,
    pub builtin: bool,
    pub uses_env_refs: bool,
    pub targets: Vec<McpTargetView>,
    pub synced_count: usize,
    pub attention_count: usize,
}

#[derive(Debug, Clone, Serialize)]
pub struct McpOverview {
    pub servers: Vec<McpServerView>,
    pub agents: Vec<McpAgentMeta>,
    pub backup_dir: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct McpAgentDiff {
    pub agent: String,
    pub action: String,
    pub reason: Option<String>,
    pub diff: Option<FileDiff>,
}

#[derive(Debug, Clone, Serialize)]
pub struct McpDiffPlan {
    pub server_name: String,
    pub changes: Vec<McpAgentDiff>,
    pub skipped: Vec<McpAgentDiff>,
    pub write_count: usize,
}

#[derive(Debug, Clone, Serialize)]
pub struct McpAgentOutcome {
    pub agent: String,
    pub status: String,
    pub message: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct McpSyncOutcome {
    pub server: McpServerView,
    pub outcomes: Vec<McpAgentOutcome>,
}

#[derive(Debug, Clone, Serialize)]
pub struct McpImportSource {
    pub agent: String,
    pub path: String,
    pub ownership: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct McpImportCandidate {
    pub id: String,
    pub name: String,
    pub transport: McpTransport,
    pub command: String,
    pub args: Vec<String>,
    pub cwd: String,
    pub url: String,
    pub env_refs: BTreeMap<String, String>,
    pub header_refs: BTreeMap<String, String>,
    pub plaintext_env_keys: Vec<String>,
    pub plaintext_header_keys: Vec<String>,
    pub sources: Vec<McpImportSource>,
    pub status: String,
    pub conflict_reason: Option<String>,
    pub already_in_library: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct McpImportPreview {
    pub candidates: Vec<McpImportCandidate>,
    pub failures: Vec<(String, String)>,
    pub scanned_agents: usize,
}

#[derive(Debug, Clone, Deserialize)]
pub struct McpImportChoice {
    pub candidate_id: String,
    pub target_name: Option<String>,
    #[serde(default)]
    pub convert_secrets_to_env_refs: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct McpImportOutcome {
    pub imported: Vec<String>,
    pub skipped: Vec<(String, String)>,
}
