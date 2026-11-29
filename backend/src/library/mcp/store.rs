use std::collections::{BTreeMap, BTreeSet};
use std::path::PathBuf;

use rusqlite::{params, Connection, OptionalExtension};

use super::format::{entry_hash_for_server, entry_hash_from_value, is_supported_agent};
use super::types::{McpServerRecord, McpTransport, MCP_AGENTS};
use crate::library::{agent_key, agents};

#[derive(Debug, Clone)]
pub struct AppliedRow {
    pub agent: String,
    pub path: String,
    pub name: String,
    pub entry_hash: String,
    pub written_ms: i64,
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
                conn.execute(
                    "INSERT INTO mcp_servers(name, transport, command, args_json, cwd, env_json, url, headers_json, enabled, note, source, updated_ms)
                     VALUES('jolu-search', 'stdio', ?1, ?2, '', '{}', '', '{}', 1, 'Jolu 内置免费联网搜索，开箱即用', 'builtin', ?3)",
                    params![cmd, args_json, now],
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

    // 仅从旧表只读迁入（保留 library_applied 不删不改，确保迁移可恢复）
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
    path: &std::path::Path,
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

pub fn normalize_path_key(path: &std::path::Path) -> String {
    path.to_string_lossy().replace('\\', "/")
}

pub fn list_servers(conn: &Connection) -> Result<Vec<McpServerRecord>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT name, transport, command, args_json, cwd, env_json, url, headers_json, enabled, note, source, updated_ms
             FROM mcp_servers
             ORDER BY CASE WHEN source = 'builtin' THEN 0 ELSE 1 END, LOWER(name) ASC",
        )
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
    conn.query_row(
        "SELECT name, transport, command, args_json, cwd, env_json, url, headers_json, enabled, note, source, updated_ms
         FROM mcp_servers WHERE name = ?1",
        [name],
        map_server_row,
    )
    .optional()
    .map_err(|e| format!("查询 MCP 条目失败：{e}"))
}

fn map_server_row(row: &rusqlite::Row<'_>) -> rusqlite::Result<McpServerRecord> {
    let transport_str: String = row.get(1)?;
    let args_json: String = row.get(3)?;
    let env_json: String = row.get(5)?;
    let headers_json: String = row.get(7)?;
    let enabled_int: i64 = row.get(8)?;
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
    })
}

pub fn upsert_server(conn: &Connection, record: &McpServerRecord) -> Result<(), String> {
    let args_json = serde_json::to_string(&record.args).map_err(|e| e.to_string())?;
    let env_json = serde_json::to_string(&record.env).map_err(|e| e.to_string())?;
    let headers_json = serde_json::to_string(&record.headers).map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT INTO mcp_servers(name, transport, command, args_json, cwd, env_json, url, headers_json, enabled, note, source, updated_ms)
         VALUES(?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)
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
           updated_ms = excluded.updated_ms",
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
        ],
    )
    .map_err(|e| format!("保存 MCP 条目失败：{e}"))?;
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

pub fn list_targets(conn: &Connection, server: &str) -> BTreeSet<String> {
    let Ok(mut stmt) = conn.prepare(
        "SELECT agent FROM mcp_targets WHERE server = ?1 AND scope = 'global' AND project_dir = ''",
    ) else {
        return BTreeSet::new();
    };
    stmt.query_map([server], |row| row.get::<_, String>(0))
        .map(|rows| rows.filter_map(Result::ok).collect())
        .unwrap_or_default()
}

pub fn replace_targets(conn: &Connection, server: &str, agents: &[String]) -> Result<(), String> {
    conn.execute(
        "DELETE FROM mcp_targets WHERE server = ?1 AND scope = 'global' AND project_dir = ''",
        [server],
    )
    .map_err(|e| format!("更新 MCP 分发目标失败：{e}"))?;
    for agent in agents {
        if MCP_AGENTS.contains(&agent.as_str()) {
            add_target(conn, server, agent)?;
        }
    }
    Ok(())
}

pub fn add_target(conn: &Connection, server: &str, agent: &str) -> Result<(), String> {
    conn.execute(
        "INSERT OR IGNORE INTO mcp_targets(server, agent, scope, project_dir) VALUES(?1, ?2, 'global', '')",
        params![server, agent],
    )
    .map_err(|e| format!("记录 MCP 目标失败：{e}"))?;
    Ok(())
}

pub fn remove_target(conn: &Connection, server: &str, agent: &str) -> Result<(), String> {
    conn.execute(
        "DELETE FROM mcp_targets WHERE server = ?1 AND agent = ?2 AND scope = 'global' AND project_dir = ''",
        params![server, agent],
    )
    .map_err(|e| format!("移除 MCP 目标失败：{e}"))?;
    Ok(())
}

pub fn get_applied(conn: &Connection, agent: &str, path: &std::path::Path, name: &str) -> Option<AppliedRow> {
    let path_key = normalize_path_key(path);
    conn.query_row(
        "SELECT agent, path, name, entry_hash, written_ms FROM mcp_applied WHERE agent = ?1 AND path = ?2 AND name = ?3",
        params![agent, path_key, name],
        |row| {
            Ok(AppliedRow {
                agent: row.get(0)?,
                path: row.get(1)?,
                name: row.get(2)?,
                entry_hash: row.get(3)?,
                written_ms: row.get(4)?,
            })
        },
    )
    .optional()
    .unwrap_or(None)
}

pub fn list_all_applied(conn: &Connection) -> Vec<AppliedRow> {
    let Ok(mut stmt) = conn.prepare(
        "SELECT agent, path, name, entry_hash, written_ms FROM mcp_applied ORDER BY written_ms ASC",
    ) else {
        return Vec::new();
    };
    stmt.query_map([], |row| {
        Ok(AppliedRow {
            agent: row.get(0)?,
            path: row.get(1)?,
            name: row.get(2)?,
            entry_hash: row.get(3)?,
            written_ms: row.get(4)?,
        })
    })
    .map(|rows| rows.filter_map(Result::ok).collect())
    .unwrap_or_default()
}

pub fn upsert_applied(
    conn: &Connection,
    agent: &str,
    path: &std::path::Path,
    name: &str,
    entry_hash: &str,
) -> Result<(), String> {
    let now = chrono::Utc::now().timestamp_millis();
    let path_key = normalize_path_key(path);
    conn.execute(
        "INSERT INTO mcp_applied(agent, scope, path, name, entry_hash, written_ms)
         VALUES(?1, 'global', ?2, ?3, ?4, ?5)
         ON CONFLICT(agent, path, name) DO UPDATE SET entry_hash = excluded.entry_hash, written_ms = excluded.written_ms",
        params![agent, path_key, name, entry_hash, now],
    )
    .map_err(|e| format!("登记 mcp_applied 失败：{e}"))?;
    Ok(())
}

pub fn delete_applied(conn: &Connection, agent: &str, path: &std::path::Path, name: &str) -> Result<(), String> {
    let path_key = normalize_path_key(path);
    conn.execute(
        "DELETE FROM mcp_applied WHERE agent = ?1 AND path = ?2 AND name = ?3",
        params![agent, path_key, name],
    )
    .map_err(|e| format!("清理 mcp_applied 失败：{e}"))?;
    Ok(())
}
