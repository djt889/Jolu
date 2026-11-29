use std::collections::BTreeSet;
use std::path::{Path, PathBuf};

use rusqlite::Connection;

use super::format::{
    check_agent_compatibility, entry_hash_for_server, entry_hash_from_value, render_file_remove,
    render_file_upsert, server_uses_env_refs, supports_env_refs, supports_sse,
};
use super::store::{self, AppliedRow};
use super::types::{
    McpAgentDiff, McpAgentOutcome, McpDiffPlan, McpServerRecord, McpServerView, McpTargetView,
    McpTransport, MCP_AGENTS,
};
use crate::gateway::wiring_diff::{diff_file, display_path};
use crate::library::{agent_key, agents};

pub(crate) struct PlannedWrite {
    pub agent: String,
    pub path: PathBuf,
    pub after_text: String,
    pub new_hash: Option<String>,
    pub action: String,
}

pub fn inspect_server_view(
    conn: &Connection,
    path_of: &impl Fn(&str) -> Option<PathBuf>,
    server: &McpServerRecord,
) -> McpServerView {
    let selected_set = store::list_targets(conn, &server.name);
    let uses_env = server_uses_env_refs(server);
    let mut targets = Vec::with_capacity(MCP_AGENTS.len());
    let mut synced_count = 0usize;
    let mut attention_count = 0usize;

    for agent in MCP_AGENTS {
        let selected = selected_set.contains(*agent);
        let view = inspect_single_target(conn, path_of, server, agent, selected, uses_env);
        if view.status == "synced" {
            synced_count += 1;
        } else if matches!(view.status.as_str(), "user_modified" | "foreign_conflict" | "error") {
            attention_count += 1;
        }
        targets.push(view);
    }

    McpServerView {
        builtin: server.source == "builtin",
        uses_env_refs: uses_env,
        server: server.clone(),
        targets,
        synced_count,
        attention_count,
    }
}

fn inspect_single_target(
    conn: &Connection,
    path_of: &impl Fn(&str) -> Option<PathBuf>,
    server: &McpServerRecord,
    agent: &str,
    selected: bool,
    uses_env: bool,
) -> McpTargetView {
    let env_ref_blocked = uses_env && !supports_env_refs(agent);
    let transport_blocked = server.transport == McpTransport::Sse && !supports_sse(agent);
    let Some(path) = path_of(agent) else {
        return McpTargetView {
            agent: agent.to_string(),
            selected,
            status: if selected { "error".into() } else { "unselected".into() },
            detail: Some("无法定位用户配置目录".into()),
            path: String::new(),
            env_ref_blocked,
            transport_blocked,
        };
    };
    let shown_path = display_path(&path);
    let applied = store::get_applied(conn, agent, &path, &server.name);
    let disk_hash = read_entry_hash(&path, agent, &server.name);

    let (status, detail) = match disk_hash {
        Err(reason) => ("error".to_string(), Some(reason)),
        Ok(on_disk) => classify_target_state(server, agent, selected, applied.as_ref(), on_disk.as_deref()),
    };

    McpTargetView {
        agent: agent.to_string(),
        selected,
        status,
        detail,
        path: shown_path,
        env_ref_blocked,
        transport_blocked,
    }
}

fn classify_target_state(
    server: &McpServerRecord,
    agent: &str,
    selected: bool,
    applied: Option<&AppliedRow>,
    on_disk_hash: Option<&str>,
) -> (String, Option<String>) {
    if let Some(app) = applied {
        if let Some(actual) = on_disk_hash {
            if actual != app.entry_hash {
                return (
                    "user_modified".into(),
                    Some("本机配置中的该条目已被手动修改，自动同步会跳过以防覆盖".into()),
                );
            }
        }
    }

    if !selected {
        if applied.is_some() && on_disk_hash.is_some() {
            return ("pending_remove".into(), Some("取消勾选后将从该工具移除".into()));
        }
        return ("unselected".into(), None);
    }

    if let Err(reason) = check_agent_compatibility(agent, server) {
        return ("incompatible".into(), Some(reason));
    }

    if !server.enabled {
        return ("disabled_preserved".into(), Some("已停用，重新启用后自动恢复同步".into()));
    }

    let desired_hash = match entry_hash_for_server(agent, server) {
        Ok(h) => h,
        Err(reason) => return ("incompatible".into(), Some(reason)),
    };

    match (applied, on_disk_hash) {
        (Some(_), Some(actual)) if actual == desired_hash => ("synced".into(), None),
        (Some(_), Some(_)) => ("pending".into(), Some("配置已更新，保存后同步".into())),
        (Some(_), None) => ("pending".into(), Some("配置文件中已不存在，同步时将重新写入".into())),
        (None, Some(_)) => (
            "foreign_conflict".into(),
            Some("配置中已存在同名外部条目，未由 Jolu 接管".into()),
        ),
        (None, None) => ("pending".into(), Some("尚未写入配置".into())),
    }
}

fn read_entry_hash(path: &Path, agent: &str, name: &str) -> Result<Option<String>, String> {
    let Some(key) = agent_key(agent) else {
        return Err(format!("{agent} 不受支持"));
    };
    let entries = agents::read_entries(path, agent, key)?;
    Ok(entries
        .into_iter()
        .find(|(entry_name, _)| entry_name == name)
        .map(|(_, val)| entry_hash_from_value(&val)))
}

pub(crate) fn build_sync_plan(
    conn: &Connection,
    path_of: &impl Fn(&str) -> Option<PathBuf>,
    server: &McpServerRecord,
    selected_agents: &BTreeSet<String>,
    force_agents: &BTreeSet<String>,
) -> (McpDiffPlan, Vec<PlannedWrite>, Vec<McpAgentOutcome>) {
    let mut changes = Vec::new();
    let mut skipped = Vec::new();
    let mut writes = Vec::new();
    let mut outcomes = Vec::new();

    for agent in MCP_AGENTS {
        let selected = selected_agents.contains(*agent);
        let force = force_agents.contains(*agent);
        let Some(path) = path_of(agent) else {
            if selected {
                push_skip(&mut skipped, &mut outcomes, agent, "error", "无法定位用户配置目录");
            }
            continue;
        };
        let applied = store::get_applied(conn, agent, &path, &server.name);
        let should_exist = server.enabled && selected;

        if !should_exist && applied.is_none() {
            continue;
        }

        let existing_text = match read_optional_file(&path) {
            Ok(t) => t,
            Err(reason) => {
                push_skip(&mut skipped, &mut outcomes, agent, "error", &reason);
                continue;
            }
        };
        let on_disk_hash = match read_entry_hash(&path, agent, &server.name) {
            Ok(h) => h,
            Err(reason) => {
                push_skip(&mut skipped, &mut outcomes, agent, "error", &reason);
                continue;
            }
        };

        if let (Some(app), Some(actual)) = (applied.as_ref(), on_disk_hash.as_deref()) {
            if actual != app.entry_hash && !force {
                let reason = "该条目已被外部手动修改，跳过以防覆盖";
                push_skip(&mut skipped, &mut outcomes, agent, "user_modified", reason);
                continue;
            }
        }

        if should_exist {
            if let Err(reason) = check_agent_compatibility(agent, server) {
                push_skip(&mut skipped, &mut outcomes, agent, "incompatible", &reason);
                continue;
            }
            if applied.is_none() && on_disk_hash.is_some() && !force {
                let reason = "配置中已存在同名外部条目，未自动覆盖";
                push_skip(&mut skipped, &mut outcomes, agent, "foreign_conflict", reason);
                continue;
            }
            let desired_hash = match entry_hash_for_server(agent, server) {
                Ok(h) => h,
                Err(reason) => {
                    push_skip(&mut skipped, &mut outcomes, agent, "incompatible", &reason);
                    continue;
                }
            };
            if on_disk_hash.as_deref() == Some(desired_hash.as_str()) {
                if applied.is_none() {
                    // 文件内容已与目标完全一致且用户显式强制接管时无需重写文件，仅登记 applied
                    writes.push(PlannedWrite {
                        agent: (*agent).to_string(),
                        path: path.clone(),
                        after_text: existing_text.clone().unwrap_or_default(),
                        new_hash: Some(desired_hash),
                        action: "adopt".into(),
                    });
                }
                skipped.push(McpAgentDiff {
                    agent: (*agent).to_string(),
                    action: "unchanged".into(),
                    reason: Some("内容无变化，无需写入".into()),
                    diff: None,
                });
                outcomes.push(McpAgentOutcome {
                    agent: (*agent).to_string(),
                    status: "unchanged".into(),
                    message: None,
                });
                continue;
            }
            match render_file_upsert(&path, existing_text.as_deref(), agent, server) {
                Ok(after_text) => {
                    let action = if on_disk_hash.is_some() { "update" } else { "add" };
                    let diff = diff_file(&path, existing_text.as_deref(), &after_text);
                    changes.push(McpAgentDiff {
                        agent: (*agent).to_string(),
                        action: action.into(),
                        reason: None,
                        diff: Some(diff),
                    });
                    writes.push(PlannedWrite {
                        agent: (*agent).to_string(),
                        path,
                        after_text,
                        new_hash: Some(desired_hash),
                        action: action.into(),
                    });
                }
                Err(reason) => push_skip(&mut skipped, &mut outcomes, agent, "error", &reason),
            }
        } else {
            if on_disk_hash.is_none() {
                writes.push(PlannedWrite {
                    agent: (*agent).to_string(),
                    path,
                    after_text: String::new(),
                    new_hash: None,
                    action: "cleanup_record".into(),
                });
                continue;
            }
            match render_file_remove(&path, existing_text.as_deref(), agent, &server.name) {
                Ok(Some(after_text)) => {
                    let diff = diff_file(&path, existing_text.as_deref(), &after_text);
                    changes.push(McpAgentDiff {
                        agent: (*agent).to_string(),
                        action: "remove".into(),
                        reason: None,
                        diff: Some(diff),
                    });
                    writes.push(PlannedWrite {
                        agent: (*agent).to_string(),
                        path,
                        after_text,
                        new_hash: None,
                        action: "remove".into(),
                    });
                }
                Ok(None) => {
                    writes.push(PlannedWrite {
                        agent: (*agent).to_string(),
                        path,
                        after_text: String::new(),
                        new_hash: None,
                        action: "cleanup_record".into(),
                    });
                }
                Err(reason) => push_skip(&mut skipped, &mut outcomes, agent, "error", &reason),
            }
        }
    }

    let write_count = changes.len();
    let plan = McpDiffPlan {
        server_name: server.name.clone(),
        changes,
        skipped,
        write_count,
    };
    (plan, writes, outcomes)
}

fn push_skip(
    skipped: &mut Vec<McpAgentDiff>,
    outcomes: &mut Vec<McpAgentOutcome>,
    agent: &str,
    status: &str,
    reason: &str,
) {
    skipped.push(McpAgentDiff {
        agent: agent.to_string(),
        action: status.to_string(),
        reason: Some(reason.to_string()),
        diff: None,
    });
    outcomes.push(McpAgentOutcome {
        agent: agent.to_string(),
        status: status.to_string(),
        message: Some(reason.to_string()),
    });
}

fn read_optional_file(path: &Path) -> Result<Option<String>, String> {
    if !crate::steady::exists(path) {
        return Ok(None);
    }
    crate::steady::read_to_string(path)
        .map(Some)
        .map_err(|e| format!("读取 {} 失败：{e}", path.display()))
}

pub(crate) fn apply_planned_writes(
    conn: &Connection,
    backup_dir: Option<&Path>,
    server_name: &str,
    writes: &[PlannedWrite],
    mut outcomes: Vec<McpAgentOutcome>,
) -> Result<Vec<McpAgentOutcome>, String> {
    let mut file_payloads: Vec<(PathBuf, Vec<u8>)> = Vec::new();
    for w in writes {
        if matches!(w.action.as_str(), "add" | "update" | "remove") {
            if let Some(dir) = backup_dir {
                crate::gateway::wiring::backup(&w.path, dir)?;
            }
            if let Some(parent) = w.path.parent() {
                std::fs::create_dir_all(parent)
                    .map_err(|e| format!("创建 {} 失败：{e}", parent.display()))?;
            }
            file_payloads.push((w.path.clone(), w.after_text.as_bytes().to_vec()));
        }
    }

    if !file_payloads.is_empty() {
        crate::gateway::wiring::write_all_with_rollback(&file_payloads)?;
    }

    for w in writes {
        match (&w.new_hash, w.action.as_str()) {
            (Some(hash), _) => {
                store::upsert_applied(conn, &w.agent, &w.path, server_name, hash)?;
                outcomes.push(McpAgentOutcome {
                    agent: w.agent.clone(),
                    status: w.action.clone(),
                    message: None,
                });
            }
            (None, _) => {
                store::delete_applied(conn, &w.agent, &w.path, server_name)?;
                if w.action == "remove" {
                    outcomes.push(McpAgentOutcome {
                        agent: w.agent.clone(),
                        status: "removed".into(),
                        message: None,
                    });
                }
            }
        }
    }
    Ok(outcomes)
}

pub fn restore_all_mcp_at(path_of: &impl Fn(&str) -> Option<PathBuf>, conn: &Connection) -> Vec<String> {
    let mut lines = Vec::new();
    for row in store::list_all_applied(conn) {
        let Some(path) = path_of(&row.agent) else {
            lines.push(format!("失败 {} 的「{}」：配置路径不可定位", row.agent, row.name));
            continue;
        };
        let on_disk = match read_entry_hash(&path, &row.agent, &row.name) {
            Ok(h) => h,
            Err(reason) => {
                lines.push(format!("失败 {} 的「{}」：{reason}", row.agent, row.name));
                continue;
            }
        };
        match on_disk {
            None => {
                let _ = store::delete_applied(conn, &row.agent, &path, &row.name);
                lines.push(format!("跳过 {} 的「{}」（配置里已不在）", row.agent, row.name));
            }
            Some(actual) if actual != row.entry_hash => {
                let _ = store::delete_applied(conn, &row.agent, &path, &row.name);
                lines.push(format!("保留 {} 的「{}」（已被手动修改，不删除）", row.agent, row.name));
            }
            Some(_) => {
                let text = read_optional_file(&path).ok().flatten();
                match render_file_remove(&path, text.as_deref(), &row.agent, &row.name) {
                    Ok(Some(after)) => {
                        if let Err(err) = crate::gateway::wiring::write_json_atomic_public(&path, after.into_bytes()) {
                            lines.push(format!("失败 {} 的「{}」：{err}", row.agent, row.name));
                        } else {
                            let _ = store::delete_applied(conn, &row.agent, &path, &row.name);
                            lines.push(format!("已移除 {} 的「{}」", row.agent, row.name));
                        }
                    }
                    Ok(None) => {
                        let _ = store::delete_applied(conn, &row.agent, &path, &row.name);
                    }
                    Err(err) => lines.push(format!("失败 {} 的「{}」：{err}", row.agent, row.name)),
                }
            }
        }
    }
    lines
}
