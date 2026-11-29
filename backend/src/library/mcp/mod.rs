pub mod format;
pub mod import;
pub mod store;
pub mod sync;
pub mod types;

#[cfg(test)]
mod tests;

use std::collections::BTreeSet;
use std::path::{Path, PathBuf};

use rusqlite::Connection;

pub use types::{
    McpAgentDiff, McpAgentMeta, McpAgentOutcome, McpDiffPlan, McpImportCandidate, McpImportChoice,
    McpImportOutcome, McpImportPreview, McpImportSource, McpOverview, McpServerInput,
    McpServerRecord, McpServerView, McpSyncOutcome, McpTargetView, McpTransport, MCP_AGENTS,
};

fn builtin_search_cmd() -> Option<(String, Vec<String>)> {
    crate::library::search_entry_command().ok()
}

pub fn ensure_ready(conn: &Connection) -> Result<(), String> {
    store::ensure_builtin_and_migrate(conn, &format::default_config_path, builtin_search_cmd())
}

pub fn overview(conn: &Connection, backup_dir: &Path) -> Result<McpOverview, String> {
    overview_at(conn, &format::default_config_path, backup_dir, builtin_search_cmd())
}

pub fn overview_at(
    conn: &Connection,
    path_of: &impl Fn(&str) -> Option<PathBuf>,
    backup_dir: &Path,
    builtin_cmd: Option<(String, Vec<String>)>,
) -> Result<McpOverview, String> {
    store::ensure_builtin_and_migrate(conn, path_of, builtin_cmd)?;
    let records = store::list_servers(conn)?;
    let servers = records
        .iter()
        .map(|rec| sync::inspect_server_view(conn, path_of, rec))
        .collect();
    let agents = format::agent_meta_list(path_of);
    Ok(McpOverview {
        servers,
        agents,
        backup_dir: crate::gateway::wiring_diff::display_path(backup_dir),
    })
}

pub fn preview_save(conn: &Connection, input: &McpServerInput) -> Result<McpDiffPlan, String> {
    preview_save_at(conn, &format::default_config_path, input, builtin_search_cmd())
}

pub fn preview_save_at(
    conn: &Connection,
    path_of: &impl Fn(&str) -> Option<PathBuf>,
    input: &McpServerInput,
    builtin_cmd: Option<(String, Vec<String>)>,
) -> Result<McpDiffPlan, String> {
    store::ensure_builtin_and_migrate(conn, path_of, builtin_cmd)?;
    let record = resolve_draft_record(conn, input)?;
    let selected: BTreeSet<String> = input
        .targets
        .iter()
        .filter(|a| format::is_supported_agent(a))
        .cloned()
        .collect();
    let force: BTreeSet<String> = input.force_agents.iter().cloned().collect();
    let (plan, _, _) = sync::build_sync_plan(conn, path_of, &record, &selected, &force);
    Ok(plan)
}

pub fn save_server(
    conn: &Connection,
    backup_dir: &Path,
    input: &McpServerInput,
) -> Result<McpSyncOutcome, String> {
    save_server_at(conn, &format::default_config_path, Some(backup_dir), input, builtin_search_cmd())
}

pub fn save_server_at(
    conn: &Connection,
    path_of: &impl Fn(&str) -> Option<PathBuf>,
    backup_dir: Option<&Path>,
    input: &McpServerInput,
    builtin_cmd: Option<(String, Vec<String>)>,
) -> Result<McpSyncOutcome, String> {
    store::ensure_builtin_and_migrate(conn, path_of, builtin_cmd)?;
    let record = resolve_draft_record(conn, input)?;
    let selected: BTreeSet<String> = input
        .targets
        .iter()
        .filter(|a| format::is_supported_agent(a))
        .cloned()
        .collect();
    let force: BTreeSet<String> = input.force_agents.iter().cloned().collect();

    store::upsert_server(conn, &record)?;
    let target_vec: Vec<String> = selected.iter().cloned().collect();
    store::replace_targets(conn, &record.name, &target_vec)?;

    let (_, writes, pre_outcomes) = sync::build_sync_plan(conn, path_of, &record, &selected, &force);
    let outcomes = sync::apply_planned_writes(conn, backup_dir, &record.name, &writes, pre_outcomes)?;
    let server = sync::inspect_server_view(conn, path_of, &record);
    Ok(McpSyncOutcome { server, outcomes })
}

fn resolve_draft_record(conn: &Connection, input: &McpServerInput) -> Result<McpServerRecord, String> {
    let existing = store::get_server(conn, input.name.trim())?;
    if let Some(prev) = existing.as_ref().filter(|r| r.source == "builtin") {
        // 内置条目允许修改启用开关、备注和下发目标，但保持内置启动命令不变
        let mut record = prev.clone();
        record.enabled = input.enabled;
        if !input.note.trim().is_empty() {
            record.note = input.note.trim().to_string();
        }
        record.updated_ms = chrono::Utc::now().timestamp_millis();
        return Ok(record);
    }
    let mut record = format::validate_server_input(input)?;
    if let Some(prev) = existing {
        record.source = prev.source;
    }
    Ok(record)
}

pub fn set_enabled(
    conn: &Connection,
    backup_dir: &Path,
    name: &str,
    enabled: bool,
) -> Result<McpSyncOutcome, String> {
    set_enabled_at(conn, &format::default_config_path, Some(backup_dir), name, enabled, builtin_search_cmd())
}

pub fn set_enabled_at(
    conn: &Connection,
    path_of: &impl Fn(&str) -> Option<PathBuf>,
    backup_dir: Option<&Path>,
    name: &str,
    enabled: bool,
    builtin_cmd: Option<(String, Vec<String>)>,
) -> Result<McpSyncOutcome, String> {
    store::ensure_builtin_and_migrate(conn, path_of, builtin_cmd)?;
    let mut record = store::get_server(conn, name)?
        .ok_or_else(|| format!("未找到 MCP 条目「{name}」"))?;
    record.enabled = enabled;
    record.updated_ms = chrono::Utc::now().timestamp_millis();
    store::set_server_enabled(conn, name, enabled)?;

    // 停用时保留 mcp_targets，仅从目标 Agent 文件撤掉 Jolu 管理的条目；重新启用时自动恢复
    let selected = store::list_targets(conn, name);
    let force = BTreeSet::new();
    let (_, writes, pre_outcomes) = sync::build_sync_plan(conn, path_of, &record, &selected, &force);
    let outcomes = sync::apply_planned_writes(conn, backup_dir, name, &writes, pre_outcomes)?;
    let server = sync::inspect_server_view(conn, path_of, &record);
    Ok(McpSyncOutcome { server, outcomes })
}

pub fn delete_server(
    conn: &Connection,
    backup_dir: &Path,
    name: &str,
) -> Result<Vec<McpAgentOutcome>, String> {
    delete_server_at(conn, &format::default_config_path, Some(backup_dir), name, builtin_search_cmd())
}

pub fn delete_server_at(
    conn: &Connection,
    path_of: &impl Fn(&str) -> Option<PathBuf>,
    backup_dir: Option<&Path>,
    name: &str,
    builtin_cmd: Option<(String, Vec<String>)>,
) -> Result<Vec<McpAgentOutcome>, String> {
    store::ensure_builtin_and_migrate(conn, path_of, builtin_cmd)?;
    let mut record = store::get_server(conn, name)?
        .ok_or_else(|| format!("未找到 MCP 条目「{name}」"))?;
    if record.source == "builtin" {
        return Err("内置条目 jolu-search 不可删除，可通过总开关停用".into());
    }
    record.enabled = false;
    let empty = BTreeSet::new();
    let (_, writes, pre_outcomes) = sync::build_sync_plan(conn, path_of, &record, &empty, &empty);
    let outcomes = sync::apply_planned_writes(conn, backup_dir, name, &writes, pre_outcomes)?;
    // 用户手动改过的目标不被删文件，同时释放应用记账避免孤立记录
    for agent in MCP_AGENTS {
        if let Some(path) = path_of(agent) {
            let _ = store::delete_applied(conn, agent, &path, name);
        }
    }
    store::delete_server_row(conn, name)?;
    Ok(outcomes)
}

pub fn resolve_target(
    conn: &Connection,
    backup_dir: &Path,
    name: &str,
    agent: &str,
    action: &str,
) -> Result<McpSyncOutcome, String> {
    resolve_target_at(conn, &format::default_config_path, Some(backup_dir), name, agent, action, builtin_search_cmd())
}

pub fn resolve_target_at(
    conn: &Connection,
    path_of: &impl Fn(&str) -> Option<PathBuf>,
    backup_dir: Option<&Path>,
    name: &str,
    agent: &str,
    action: &str,
    builtin_cmd: Option<(String, Vec<String>)>,
) -> Result<McpSyncOutcome, String> {
    store::ensure_builtin_and_migrate(conn, path_of, builtin_cmd)?;
    let record = store::get_server(conn, name)?
        .ok_or_else(|| format!("未找到 MCP 条目「{name}」"))?;
    if !format::is_supported_agent(agent) {
        return Err(format!("不支持的 Agent：{agent}"));
    }
    match action {
        "overwrite" => {
            store::add_target(conn, name, agent)?;
            let selected = store::list_targets(conn, name);
            let mut force = BTreeSet::new();
            force.insert(agent.to_string());
            let (_, writes, pre_outcomes) = sync::build_sync_plan(conn, path_of, &record, &selected, &force);
            let outcomes = sync::apply_planned_writes(conn, backup_dir, name, &writes, pre_outcomes)?;
            let server = sync::inspect_server_view(conn, path_of, &record);
            Ok(McpSyncOutcome { server, outcomes })
        }
        "release" => {
            store::remove_target(conn, name, agent)?;
            if let Some(path) = path_of(agent) {
                store::delete_applied(conn, agent, &path, name)?;
            }
            let server = sync::inspect_server_view(conn, path_of, &record);
            Ok(McpSyncOutcome {
                server,
                outcomes: vec![McpAgentOutcome {
                    agent: agent.to_string(),
                    status: "released".into(),
                    message: Some("已交还给用户管理，原配置文件保持不变".into()),
                }],
            })
        }
        other => Err(format!("不支持的冲突处理动作：{other}")),
    }
}

pub fn import_scan(conn: &Connection) -> Result<McpImportPreview, String> {
    ensure_ready(conn)?;
    Ok(import::import_scan_at(&format::default_config_path, conn))
}

pub fn import_apply(conn: &Connection, choices: &[McpImportChoice]) -> Result<McpImportOutcome, String> {
    ensure_ready(conn)?;
    import::import_apply_at(&format::default_config_path, conn, choices)
}

pub fn restore_all_mcp(conn: &Connection) -> Vec<String> {
    sync::restore_all_mcp_at(&format::default_config_path, conn)
}
