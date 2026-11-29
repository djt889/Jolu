use std::collections::{BTreeMap, BTreeSet};
use std::path::{Path, PathBuf};

use rusqlite::{params, Connection, OptionalExtension};

use super::format::{
    entry_hash_for_server, entry_hash_from_value, is_supported_agent, normalize_project_dir,
    project_key,
};
use super::types::{
    McpProjectEntry, McpServerRecord, McpToolInfo, McpTransport, MCP_AGENTS, MCP_HUB_ENTRY_NAME,
};
use crate::library::{agent_key, agents};

#[derive(Debug, Clone)]
pub struct AppliedRow {
    pub agent: String,
    pub scope: String,
    pub path: String,
    pub name: String,
    pub entry_hash: String,
    pub written_ms: i64,
}

#[derive(Debug, Clone)]
pub struct TargetRow {
    pub server: String,
    pub agent: String,
    pub scope: String,
    pub project_dir: String,
}

pub fn ensure_builtin_and_migrate(
    conn: &Connection,
    path_of: &impl Fn(&str) -> Option<PathBuf>,
    builtin_cmd: Option<(String, Vec<String>)>,
) -> Result<(), String> {
    let now = chrono::Utc::now().timestamp_millis();
    if let Some((cmd, args)) = builtin_cmd {
        let args_json = serde_json::to_string(&args).unwrap_or_else(|_| "[]".into());
        let existing = get_server(conn, "jolu-search")?;
        match existing {
            None => {
                let default_tools = serde_json::to_string(&[
                    McpToolInfo {
                        name: "web_search".into(),
                        description: "联网搜索并返回网页结果列表".into(),
                        input_schema: None,
                    },
                    McpToolInfo {
                        name: "web_fetch".into(),
                        description: "读取公网网页正文并转为纯文本".into(),
                        input_schema: None,
                    },
                ])
                .unwrap_or_else(|_| "[]".into());
                conn.execute(
                    "INSERT INTO mcp_servers(name, transport, command, args_json, cwd, env_json, url, headers_json, enabled, note, source, updated_ms, disabled_tools_json, hub_mode, cached_tools_json)
                     VALUES('jolu-search', 'stdio', ?1, ?2, '', '{}', '', '{}', 1, 'Jolu 内置免费联网搜索，开箱即用', 'builtin', ?3, '[]', 'auto', ?4)",
                    params![cmd, args_json, now, default_tools],
                )
                .map_err(|e| format!("初始化内置 jolu-search 失败：{e}"))?;
            }
            Some(row) if row.source == "builtin" && (row.command != cmd || row.args != args) => {
                conn.execute(
                    "UPDATE mcp_servers SET command = ?1, args_json = ?2, updated_ms = ?3 WHERE name = 'jolu-search' AND source = 'builtin'",
                    params![cmd, args_json, now],
                )
                .map_err(|e| format!("更新内置 jolu-search 路径失败：{e}"))?;
            }
            _ => {}
        }
    }

    let already_migrated: bool = conn
        .query_row(
            "SELECT 1 FROM migration_log WHERE kind = 'mcp_library_v1' LIMIT 1",
            [],
            |_| Ok(()),
        )
        .optional()
        .unwrap_or(None)
        .is_some();
    if already_migrated {
        return Ok(());
    }

    let legacy_rows = load_legacy_applied(conn);
    for (agent, name, payload_json, installed_ms) in legacy_rows {
        if !is_supported_agent(&agent) {
            continue;
        }
        let Some(server) = get_server(conn, &name)? else { continue };
        let _ = add_target(conn, &name, &agent);
        let Some(path) = path_of(&agent) else { continue };
        let path_str = normalize_path_key(&path);
        let entry_hash = compute_migrated_hash(&path, &agent, &name, &payload_json, &server);
        let _ = conn.execute(
            "INSERT OR IGNORE INTO mcp_applied(agent, scope, path, name, entry_hash, written_ms)
             VALUES(?1, 'global', ?2, ?3, ?4, ?5)",
            params![agent, path_str, name, entry_hash, installed_ms],
        );
    }
    let _ = conn.execute(
        "INSERT INTO migration_log(at_ms, kind, detail) VALUES(?1, 'mcp_library_v1', 'migrated legacy library_applied to mcp_targets/mcp_applied')",
        params![now],
    );
    Ok(())
}

fn load_legacy_applied(conn: &Connection) -> Vec<(String, String, String, i64)> {
    let Ok(mut stmt) = conn.prepare(
        "SELECT agent, name, payload_json, installed_ms FROM library_applied WHERE kind = 'mcp_server'",
    ) else {
        return Vec::new();
    };
    stmt.query_map([], |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?, row.get(3)?)))
        .map(|rows| rows.filter_map(Result::ok).collect())
        .unwrap_or_default()
}

fn compute_migrated_hash(
    path: &Path,
    agent: &str,
    name: &str,
    payload_json: &str,
    fallback_server: &McpServerRecord,
) -> String {
    if let Ok(crate::library::LibraryItem::McpServer(prev)) = serde_json::from_str(payload_json) {
        let prev_record = McpServerRecord {
            name: prev.name,
            transport: McpTransport::Stdio,
            command: prev.command,
            args: prev.args,
            cwd: String::new(),
            env: BTreeMap::new(),
            url: String::new(),
            headers: BTreeMap::new(),
            enabled: true,
            note: String::new(),
            source: "builtin".into(),
            updated_ms: 0,
            disabled_tools: Vec::new(),
            hub_mode: "auto".into(),
            cached_tools: Vec::new(),
            tools_probed_ms: None,
        };
        if let Ok(hash) = entry_hash_for_server(agent, &prev_record) {
            return hash;
        }
    }
    if let Some(key) = agent_key(agent) {
        if let Ok(entries) = agents::read_entries(path, agent, key) {
            if let Some((_, raw)) = entries.into_iter().find(|(n, _)| n == name) {
                return entry_hash_from_value(&raw);
            }
        }
    }
    entry_hash_for_server(agent, fallback_server).unwrap_or_default()
}

pub fn normalize_path_key(path: &Path) -> String {
    path.to_string_lossy().replace('\\', "/")
}

const SERVER_SELECT: &str =
    "SELECT name, transport, command, args_json, cwd, env_json, url, headers_json, enabled, note, source, updated_ms, disabled_tools_json, hub_mode, cached_tools_json, tools_probed_ms FROM mcp_servers";

pub fn list_servers(conn: &Connection) -> Result<Vec<McpServerRecord>, String> {
    let sql = format!(
        "{SERVER_SELECT} ORDER BY CASE WHEN source = 'builtin' THEN 0 ELSE 1 END, LOWER(name) ASC"
    );
    let mut stmt = conn
        .prepare(&sql)
        .map_err(|e| format!("读取 mcp_servers 失败：{e}"))?;
    let rows = stmt
        .query_map([], map_server_row)
        .map_err(|e| format!("查询 mcp_servers 失败：{e}"))?;
    let mut out = Vec::new();
    for row in rows {
        out.push(row.map_err(|e| format!("解析 mcp_servers 行失败：{e}"))?);
    }
    Ok(out)
}

pub fn get_server(conn: &Connection, name: &str) -> Result<Option<McpServerRecord>, String> {
    let sql = format!("{SERVER_SELECT} WHERE name = ?1");
    conn.query_row(&sql, [name], map_server_row)
        .optional()
        .map_err(|e| format!("查询 MCP 条目失败：{e}"))
}

fn map_server_row(row: &rusqlite::Row<'_>) -> rusqlite::Result<McpServerRecord> {
    let transport_str: String = row.get(1)?;
    let args_json: String = row.get(3)?;
    let env_json: String = row.get(5)?;
    let headers_json: String = row.get(7)?;
    let enabled_int: i64 = row.get(8)?;
    let disabled_json: String = row.get::<_, Option<String>>(12)?.unwrap_or_else(|| "[]".into());
    let hub_mode: String = row.get::<_, Option<String>>(13)?.unwrap_or_else(|| "auto".into());
    let cached_json: String = row.get::<_, Option<String>>(14)?.unwrap_or_else(|| "[]".into());
    let probed_ms: Option<i64> = row.get(15)?;
    Ok(McpServerRecord {
        name: row.get(0)?,
        transport: McpTransport::parse(&transport_str).unwrap_or(McpTransport::Stdio),
        command: row.get(2)?,
        args: serde_json::from_str(&args_json).unwrap_or_default(),
        cwd: row.get(4)?,
        env: serde_json::from_str(&env_json).unwrap_or_default(),
        url: row.get(6)?,
        headers: serde_json::from_str(&headers_json).unwrap_or_default(),
        enabled: enabled_int != 0,
        note: row.get(9)?,
        source: row.get(10)?,
        updated_ms: row.get(11)?,
        disabled_tools: serde_json::from_str(&disabled_json).unwrap_or_default(),
        hub_mode: if hub_mode == "direct" { "direct".into() } else { "auto".into() },
        cached_tools: serde_json::from_str(&cached_json).unwrap_or_default(),
        tools_probed_ms: probed_ms,
    })
}

pub fn upsert_server(conn: &Connection, record: &McpServerRecord) -> Result<(), String> {
    let args_json = serde_json::to_string(&record.args).map_err(|e| e.to_string())?;
    let env_json = serde_json::to_string(&record.env).map_err(|e| e.to_string())?;
    let headers_json = serde_json::to_string(&record.headers).map_err(|e| e.to_string())?;
    let disabled_json = serde_json::to_string(&record.disabled_tools).map_err(|e| e.to_string())?;
    let cached_json = serde_json::to_string(&record.cached_tools).map_err(|e| e.to_string())?;
    let hub_mode = if record.hub_mode == "direct" { "direct" } else { "auto" };
    conn.execute(
        "INSERT INTO mcp_servers(name, transport, command, args_json, cwd, env_json, url, headers_json, enabled, note, source, updated_ms, disabled_tools_json, hub_mode, cached_tools_json, tools_probed_ms)
         VALUES(?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16)
         ON CONFLICT(name) DO UPDATE SET
           transport = excluded.transport,
           command = excluded.command,
           args_json = excluded.args_json,
           cwd = excluded.cwd,
           env_json = excluded.env_json,
           url = excluded.url,
           headers_json = excluded.headers_json,
           enabled = excluded.enabled,
           note = excluded.note,
           updated_ms = excluded.updated_ms,
           disabled_tools_json = excluded.disabled_tools_json,
           hub_mode = excluded.hub_mode",
        params![
            record.name,
            record.transport.as_str(),
            record.command,
            args_json,
            record.cwd,
            env_json,
            record.url,
            headers_json,
            i64::from(record.enabled),
            record.note,
            record.source,
            record.updated_ms,
            disabled_json,
            hub_mode,
            cached_json,
            record.tools_probed_ms,
        ],
    )
    .map_err(|e| format!("保存 MCP 条目失败：{e}"))?;
    Ok(())
}

pub fn update_cached_tools(
    conn: &Connection,
    name: &str,
    tools: &[McpToolInfo],
    probed_ms: i64,
) -> Result<(), String> {
    let cached_json = serde_json::to_string(tools).map_err(|e| e.to_string())?;
    conn.execute(
        "UPDATE mcp_servers SET cached_tools_json = ?1, tools_probed_ms = ?2 WHERE name = ?3",
        params![cached_json, probed_ms, name],
    )
    .map_err(|e| format!("保存 MCP 工具列表缓存失败：{e}"))?;
    Ok(())
}

pub fn set_server_enabled(conn: &Connection, name: &str, enabled: bool) -> Result<(), String> {
    let now = chrono::Utc::now().timestamp_millis();
    conn.execute(
        "UPDATE mcp_servers SET enabled = ?1, updated_ms = ?2 WHERE name = ?3",
        params![i64::from(enabled), now, name],
    )
    .map_err(|e| format!("更新 MCP 启停状态失败：{e}"))?;
    Ok(())
}

pub fn delete_server_row(conn: &Connection, name: &str) -> Result<(), String> {
    conn.execute("DELETE FROM mcp_targets WHERE server = ?1", [name])
        .map_err(|e| format!("清理 MCP 目标失败：{e}"))?;
    conn.execute("DELETE FROM mcp_servers WHERE name = ?1", [name])
        .map_err(|e| format!("删除 MCP 条目失败：{e}"))?;
    Ok(())
}

pub fn list_target_rows(conn: &Connection, server: &str) -> Vec<TargetRow> {
    let Ok(mut stmt) = conn.prepare(
        "SELECT server, agent, scope, project_dir FROM mcp_targets WHERE server = ?1 ORDER BY scope ASC, project_dir ASC, agent ASC",
    ) else {
        return Vec::new();
    };
    stmt.query_map([server], |row| {
        Ok(TargetRow {
            server: row.get(0)?,
            agent: row.get(1)?,
            scope: row.get(2)?,
            project_dir: row.get(3)?,
        })
    })
    .map(|rows| rows.filter_map(Result::ok).collect())
    .unwrap_or_default()
}

pub fn list_server_scope_targets(
    conn: &Connection,
    server: &str,
) -> (String, Vec<String>, BTreeSet<String>) {
    let rows = list_target_rows(conn, server);
    let mut projects = BTreeSet::new();
    let mut agents = BTreeSet::new();
    let mut has_project = false;
    for row in rows {
        agents.insert(row.agent);
        if row.scope == "project" && !row.project_dir.is_empty() {
            has_project = true;
            projects.insert(normalize_project_dir(&row.project_dir));
        }
    }
    let scope = if has_project { "project".into() } else { "global".into() };
    (scope, projects.into_iter().collect(), agents)
}

pub fn list_targets(conn: &Connection, server: &str) -> BTreeSet<String> {
    list_server_scope_targets(conn, server).2
}

pub fn replace_targets(conn: &Connection, server: &str, agents: &[String]) -> Result<(), String> {
    replace_server_targets(conn, server, "global", &[], agents)
}

pub fn replace_server_targets(
    conn: &Connection,
    server: &str,
    scope: &str,
    project_dirs: &[String],
    agents: &[String],
) -> Result<(), String> {
    conn.execute("DELETE FROM mcp_targets WHERE server = ?1", [server])
        .map_err(|e| format!("更新 MCP 分发目标失败：{e}"))?;
    let valid_agents: Vec<&str> = agents
        .iter()
        .map(String::as_str)
        .filter(|a| MCP_AGENTS.contains(a))
        .collect();
    if scope == "project" {
        let dirs: BTreeSet<String> = project_dirs
            .iter()
            .map(|p| normalize_project_dir(p))
            .filter(|p| !p.is_empty())
            .collect();
        for dir in dirs {
            for agent in &valid_agents {
                add_scoped_target(conn, server, agent, "project", &dir)?;
            }
        }
    } else {
        for agent in &valid_agents {
            add_scoped_target(conn, server, agent, "global", "")?;
        }
    }
    Ok(())
}

pub fn add_target(conn: &Connection, server: &str, agent: &str) -> Result<(), String> {
    add_scoped_target(conn, server, agent, "global", "")
}

pub fn add_scoped_target(
    conn: &Connection,
    server: &str,
    agent: &str,
    scope: &str,
    project_dir: &str,
) -> Result<(), String> {
    let dir = if scope == "project" {
        normalize_project_dir(project_dir)
    } else {
        String::new()
    };
    conn.execute(
        "INSERT OR IGNORE INTO mcp_targets(server, agent, scope, project_dir) VALUES(?1, ?2, ?3, ?4)",
        params![server, agent, scope, dir],
    )
    .map_err(|e| format!("记录 MCP 目标失败：{e}"))?;
    Ok(())
}

pub fn remove_target(conn: &Connection, server: &str, agent: &str) -> Result<(), String> {
    conn.execute(
        "DELETE FROM mcp_targets WHERE server = ?1 AND agent = ?2",
        params![server, agent],
    )
    .map_err(|e| format!("移除 MCP 目标失败：{e}"))?;
    Ok(())
}

pub fn list_distinct_project_dirs(conn: &Connection) -> Vec<String> {
    let mut set = BTreeSet::new();
    if let Ok(mut stmt) = conn.prepare(
        "SELECT DISTINCT project_dir FROM mcp_targets WHERE scope = 'project' AND project_dir != ''",
    ) {
        if let Ok(rows) = stmt.query_map([], |row| row.get::<_, String>(0)) {
            for r in rows.flatten() {
                let norm = normalize_project_dir(&r);
                if !norm.is_empty() {
                    set.insert(norm);
                }
            }
        }
    }
    set.into_iter().collect()
}

pub fn list_hub_project_dirs_for_agent(conn: &Connection, agent: &str) -> Vec<String> {
    let mut set = BTreeSet::new();
    let Ok(mut stmt) = conn.prepare(
        "SELECT DISTINCT t.project_dir
         FROM mcp_targets t
         JOIN mcp_servers s ON s.name = t.server
         WHERE t.agent = ?1 AND t.scope = 'project' AND t.project_dir != ''
           AND s.enabled = 1 AND s.hub_mode = 'auto'",
    ) else {
        return Vec::new();
    };
    if let Ok(rows) = stmt.query_map([agent], |row| row.get::<_, String>(0)) {
        for r in rows.flatten() {
            let norm = normalize_project_dir(&r);
            if !norm.is_empty() {
                set.insert(norm);
            }
        }
    }
    set.into_iter().collect()
}

pub fn list_hub_servers_for(
    conn: &Connection,
    agent: &str,
    project_key_opt: Option<&str>,
) -> Result<Vec<McpServerRecord>, String> {
    let all = list_servers(conn)?;
    let mut out = Vec::new();
    for server in all {
        if !server.enabled || server.hub_mode != "auto" {
            continue;
        }
        let rows = list_target_rows(conn, &server.name);
        let matched = rows.iter().any(|t| {
            if t.agent != agent {
                return false;
            }
            if t.scope == "global" {
                return true;
            }
            if let Some(want_key) = project_key_opt {
                return t.scope == "project"
                    && !t.project_dir.is_empty()
                    && project_key(&t.project_dir) == want_key;
            }
            false
        });
        if matched {
            out.push(server);
        }
    }
    Ok(out)
}

pub fn collect_projects(conn: &Connection, skills_projects: &[String]) -> Vec<McpProjectEntry> {
    let mut by_key: BTreeMap<String, McpProjectEntry> = BTreeMap::new();

    let mut insert_one = |raw: &str, source: &str| {
        let norm = normalize_project_dir(raw);
        if norm.is_empty() {
            return;
        }
        let key = norm.to_ascii_lowercase();
        if by_key.contains_key(&key) {
            return;
        }
        let path_buf = PathBuf::from(&norm);
        let name = path_buf
            .file_name()
            .and_then(|s| s.to_str())
            .filter(|s| !s.is_empty())
            .unwrap_or(&norm)
            .to_string();
        by_key.insert(
            key,
            McpProjectEntry {
                exists: path_buf.is_dir(),
                path: norm,
                name,
                source: source.into(),
            },
        );
    };

    for dir in skills_projects {
        insert_one(dir, "manual");
    }
    for dir in list_distinct_project_dirs(conn) {
        insert_one(&dir, "mcp");
    }
    if let Ok(mut stmt) = conn.prepare(
        "SELECT DISTINCT cwd FROM sessions WHERE cwd IS NOT NULL AND cwd != '' ORDER BY activity_updated_ms DESC LIMIT 40",
    ) {
        if let Ok(rows) = stmt.query_map([], |row| row.get::<_, String>(0)) {
            for r in rows.flatten() {
                let p = PathBuf::from(normalize_project_dir(&r));
                if p.is_dir() {
                    insert_one(&r, "session");
                }
            }
        }
    }

    by_key.into_values().collect()
}

pub fn get_applied(conn: &Connection, agent: &str, path: &Path, name: &str) -> Option<AppliedRow> {
    let path_key = normalize_path_key(path);
    conn.query_row(
        "SELECT agent, scope, path, name, entry_hash, written_ms FROM mcp_applied WHERE agent = ?1 AND path = ?2 AND name = ?3",
        params![agent, path_key, name],
        map_applied_row,
    )
    .optional()
    .unwrap_or(None)
}

pub fn list_applied_for_server(conn: &Connection, name: &str) -> Vec<AppliedRow> {
    let Ok(mut stmt) = conn.prepare(
        "SELECT agent, scope, path, name, entry_hash, written_ms FROM mcp_applied WHERE name = ?1 ORDER BY written_ms ASC",
    ) else {
        return Vec::new();
    };
    stmt.query_map([name], map_applied_row)
        .map(|rows| rows.filter_map(Result::ok).collect())
        .unwrap_or_default()
}

pub fn list_applied_for_hub(conn: &Connection) -> Vec<AppliedRow> {
    list_applied_for_server(conn, MCP_HUB_ENTRY_NAME)
}

pub fn list_all_applied(conn: &Connection) -> Vec<AppliedRow> {
    let Ok(mut stmt) = conn.prepare(
        "SELECT agent, scope, path, name, entry_hash, written_ms FROM mcp_applied ORDER BY written_ms ASC",
    ) else {
        return Vec::new();
    };
    stmt.query_map([], map_applied_row)
        .map(|rows| rows.filter_map(Result::ok).collect())
        .unwrap_or_default()
}

fn map_applied_row(row: &rusqlite::Row<'_>) -> rusqlite::Result<AppliedRow> {
    Ok(AppliedRow {
        agent: row.get(0)?,
        scope: row.get(1)?,
        path: row.get(2)?,
        name: row.get(3)?,
        entry_hash: row.get(4)?,
        written_ms: row.get(5)?,
    })
}

pub fn upsert_applied(
    conn: &Connection,
    agent: &str,
    path: &Path,
    name: &str,
    entry_hash: &str,
) -> Result<(), String> {
    upsert_applied_scoped(conn, agent, "global", path, name, entry_hash)
}

pub fn upsert_applied_scoped(
    conn: &Connection,
    agent: &str,
    scope: &str,
    path: &Path,
    name: &str,
    entry_hash: &str,
) -> Result<(), String> {
    let now = chrono::Utc::now().timestamp_millis();
    let path_key = normalize_path_key(path);
    conn.execute(
        "INSERT INTO mcp_applied(agent, scope, path, name, entry_hash, written_ms)
         VALUES(?1, ?2, ?3, ?4, ?5, ?6)
         ON CONFLICT(agent, path, name) DO UPDATE SET
           scope = excluded.scope,
           entry_hash = excluded.entry_hash,
           written_ms = excluded.written_ms",
        params![agent, scope, path_key, name, entry_hash, now],
    )
    .map_err(|e| format!("记录 mcp_applied 失败：{e}"))?;
    Ok(())
}

pub fn delete_applied(conn: &Connection, agent: &str, path: &Path, name: &str) -> Result<(), String> {
    let path_key = normalize_path_key(path);
    conn.execute(
        "DELETE FROM mcp_applied WHERE agent = ?1 AND path = ?2 AND name = ?3",
        params![agent, path_key, name],
    )
    .map_err(|e| format!("清理 mcp_applied 失败：{e}"))?;
    Ok(())
}
