//! 通用 MCP 配置管理 IPC 命令壳层（第一期：8 个已验证 Agent · 全局作用域 · 写前备份与 Diff）。

use tauri::{Emitter, Manager};

use crate::app::state::Db;
use crate::library::mcp;

#[tauri::command]
pub(crate) fn mcp_overview(app: tauri::AppHandle) -> Result<mcp::McpOverview, String> {
    let backup_dir = crate::commands::agents::custom_backup_dir(&app)?;
    let db = app.state::<Db>();
    let conn = db.0.lock().map_err(|_| "数据库不可用".to_string())?;
    mcp::overview(&conn, &backup_dir)
}

#[tauri::command]
pub(crate) fn mcp_preview_diff(
    app: tauri::AppHandle,
    input: mcp::McpServerInput,
) -> Result<mcp::McpDiffPlan, String> {
    let db = app.state::<Db>();
    let conn = db.0.lock().map_err(|_| "数据库不可用".to_string())?;
    mcp::preview_save(&conn, &input)
}

#[tauri::command]
pub(crate) fn mcp_save(
    app: tauri::AppHandle,
    input: mcp::McpServerInput,
) -> Result<mcp::McpSyncOutcome, String> {
    let backup_dir = crate::commands::agents::custom_backup_dir(&app)?;
    let outcome = crate::cli_switch::with_switch(|| {
        let db = app.state::<Db>();
        let conn = db.0.lock().map_err(|_| "数据库不可用".to_string())?;
        mcp::save_server(&conn, &backup_dir, &input)
    })
    .map_err(|error| format!("另一实例正在修改工具配置：{error}"))?;
    let _ = app.emit(crate::events::LIBRARY_CHANGED, ());
    Ok(outcome)
}

#[tauri::command]
pub(crate) fn mcp_set_enabled(
    app: tauri::AppHandle,
    name: String,
    enabled: bool,
) -> Result<mcp::McpSyncOutcome, String> {
    let backup_dir = crate::commands::agents::custom_backup_dir(&app)?;
    let outcome = crate::cli_switch::with_switch(|| {
        let db = app.state::<Db>();
        let conn = db.0.lock().map_err(|_| "数据库不可用".to_string())?;
        mcp::set_enabled(&conn, &backup_dir, &name, enabled)
    })
    .map_err(|error| format!("另一实例正在修改工具配置：{error}"))?;
    let _ = app.emit(crate::events::LIBRARY_CHANGED, ());
    Ok(outcome)
}

#[tauri::command]
pub(crate) fn mcp_delete(
    app: tauri::AppHandle,
    name: String,
) -> Result<Vec<mcp::McpAgentOutcome>, String> {
    let backup_dir = crate::commands::agents::custom_backup_dir(&app)?;
    let outcomes = crate::cli_switch::with_switch(|| {
        let db = app.state::<Db>();
        let conn = db.0.lock().map_err(|_| "数据库不可用".to_string())?;
        mcp::delete_server(&conn, &backup_dir, &name)
    })
    .map_err(|error| format!("另一实例正在修改工具配置：{error}"))?;
    let _ = app.emit(crate::events::LIBRARY_CHANGED, ());
    Ok(outcomes)
}

#[tauri::command]
pub(crate) fn mcp_resolve_target(
    app: tauri::AppHandle,
    name: String,
    agent: String,
    action: String,
) -> Result<mcp::McpSyncOutcome, String> {
    let backup_dir = crate::commands::agents::custom_backup_dir(&app)?;
    let outcome = crate::cli_switch::with_switch(|| {
        let db = app.state::<Db>();
        let conn = db.0.lock().map_err(|_| "数据库不可用".to_string())?;
        mcp::resolve_target(&conn, &backup_dir, &name, &agent, &action)
    })
    .map_err(|error| format!("另一实例正在修改工具配置：{error}"))?;
    let _ = app.emit(crate::events::LIBRARY_CHANGED, ());
    Ok(outcome)
}

#[tauri::command]
pub(crate) fn mcp_import_scan(app: tauri::AppHandle) -> Result<mcp::McpImportPreview, String> {
    let db = app.state::<Db>();
    let conn = db.0.lock().map_err(|_| "数据库不可用".to_string())?;
    mcp::import_scan(&conn)
}

#[tauri::command]
pub(crate) fn mcp_import_apply(
    app: tauri::AppHandle,
    choices: Vec<mcp::McpImportChoice>,
) -> Result<mcp::McpImportOutcome, String> {
    let db = app.state::<Db>();
    let conn = db.0.lock().map_err(|_| "数据库不可用".to_string())?;
    let outcome = mcp::import_apply(&conn, &choices)?;
    let _ = app.emit(crate::events::LIBRARY_CHANGED, ());
    Ok(outcome)
}
