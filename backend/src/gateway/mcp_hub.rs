//! 网关 MCP 汇聚端点（第二期：`/mcp/jolu/hub/{target}`，Streamable HTTP）。
//!
//! 路径形态：
//! - `/mcp/jolu/hub/<agent>`：全局作用域
//! - `/mcp/jolu/hub/<agent>~<project_key>`：叠加指定项目作用域
//!
//! 安全边界：
//! - 单次请求体上限 4 MiB；
//! - 由 `gateway::server::local_only` 统一拦截 Origin/Referer 与局域网白名单；
//! - 非回环来源（局域网远端调用方）严格屏蔽所有本地 `stdio` 命令型 MCP，只允许远程 HTTP MCP。

use std::sync::Arc;

use axum::body::Bytes;
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use serde_json::{json, Value};

use crate::library::mcp::format::is_supported_agent;
use crate::library::mcp::runtime::{global_runtime, McpRuntime};
use crate::library::mcp::store;
use crate::proxy::ProxyDeps;

pub const HUB_BODY_LIMIT: usize = 4 * 1024 * 1024;
const PROTOCOL_VERSION: &str = "2024-11-05";

pub fn parse_hub_target(target: &str) -> Result<(&str, Option<&str>), String> {
    let trimmed = target.trim();
    let (agent, project_key) = match trimmed.split_once('~') {
        Some((a, pk)) if !pk.trim().is_empty() => (a.trim(), Some(pk.trim())),
        Some((a, _)) => (a.trim(), None),
        None => (trimmed, None),
    };
    if !is_supported_agent(agent) {
        return Err(format!("未知或暂未开放汇聚的 Agent：{agent}"));
    }
    Ok((agent, project_key))
}

pub(crate) async fn handle_post(
    deps: Arc<ProxyDeps>,
    target: String,
    remote_caller: bool,
    body: Bytes,
) -> Response {
    handle_post_with_runtime(deps, global_runtime(), &target, remote_caller, body).await
}

pub(crate) async fn handle_post_with_runtime(
    deps: Arc<ProxyDeps>,
    runtime: Arc<McpRuntime>,
    target: &str,
    remote_caller: bool,
    body: Bytes,
) -> Response {
    if body.len() > HUB_BODY_LIMIT {
        return rpc_http_error(
            StatusCode::PAYLOAD_TOO_LARGE,
            None,
            -32600,
            "MCP 汇聚请求体超过 4 MiB 上限",
        );
    }
    let (agent, project_key) = match parse_hub_target(target) {
        Ok(pair) => pair,
        Err(reason) => return rpc_http_error(StatusCode::NOT_FOUND, None, -32602, &reason),
    };
    let req: Value = match serde_json::from_slice(&body) {
        Ok(v) => v,
        Err(err) => {
            return rpc_http_error(
                StatusCode::BAD_REQUEST,
                None,
                -32700,
                &format!("无效的 JSON-RPC 请求：{err}"),
            );
        }
    };
    let method = req.get("method").and_then(Value::as_str).unwrap_or("");
    let id = req.get("id").cloned();
    let params = req.get("params").cloned().unwrap_or_else(|| json!({}));

    // 通知类消息（无 id 或 notifications/*）：按 Streamable HTTP 返回 202 Accepted
    if id.is_none() || method.starts_with("notifications/") {
        return StatusCode::ACCEPTED.into_response();
    }
    let id = id.unwrap();

    let result: Result<Value, (i64, String)> = match method {
        "initialize" => Ok(json!({
            "protocolVersion": PROTOCOL_VERSION,
            "capabilities": { "tools": { "listChanged": false } },
            "serverInfo": {
                "name": "jolu-mcp-hub",
                "version": env!("CARGO_PKG_VERSION"),
            },
        })),
        "ping" => Ok(json!({})),
        "tools/list" => {
            let servers = match load_servers(&deps, agent, project_key) {
                Ok(list) => list,
                Err(msg) => return rpc_http_error(StatusCode::INTERNAL_SERVER_ERROR, Some(id), -32603, &msg),
            };
            let tools = runtime.hub_list_tools(&servers, remote_caller).await;
            Ok(json!({ "tools": tools }))
        }
        "tools/call" => {
            let servers = match load_servers(&deps, agent, project_key) {
                Ok(list) => list,
                Err(msg) => return rpc_http_error(StatusCode::INTERNAL_SERVER_ERROR, Some(id), -32603, &msg),
            };
            let tool_name = params.get("name").and_then(Value::as_str).unwrap_or("");
            let arguments = params.get("arguments").cloned().unwrap_or_else(|| json!({}));
            if tool_name.is_empty() {
                Err((-32602, "tools/call 缺少工具名称 name".into()))
            } else {
                match runtime
                    .hub_call_tool(&servers, remote_caller, tool_name, arguments)
                    .await
                {
                    Ok(value) => Ok(value),
                    Err(reason) => Ok(json!({
                        "content": [{ "type": "text", "text": reason }],
                        "isError": true,
                    })),
                }
            }
        }
        other => Err((-32601, format!("Jolu MCP 汇聚暂不支持方法：{other}"))),
    };

    match result {
        Ok(value) => json_rpc_response(
            StatusCode::OK,
            json!({ "jsonrpc": "2.0", "id": id, "result": value }),
        ),
        Err((code, msg)) => rpc_http_error(StatusCode::OK, Some(id), code, &msg),
    }
}

pub async fn handle_get() -> Response {
    StatusCode::METHOD_NOT_ALLOWED.into_response()
}

pub async fn handle_delete() -> Response {
    StatusCode::NO_CONTENT.into_response()
}

fn load_servers(
    deps: &ProxyDeps,
    agent: &str,
    project_key: Option<&str>,
) -> Result<Vec<crate::library::mcp::McpServerRecord>, String> {
    let conn = deps.db.lock().map_err(|_| "数据库锁不可用".to_string())?;
    store::list_hub_servers_for(&conn, agent, project_key)
}

fn json_rpc_response(status: StatusCode, payload: Value) -> Response {
    (
        status,
        [(axum::http::header::CONTENT_TYPE, "application/json")],
        payload.to_string(),
    )
        .into_response()
}

fn rpc_http_error(status: StatusCode, id: Option<Value>, code: i64, message: &str) -> Response {
    json_rpc_response(
        status,
        json!({
            "jsonrpc": "2.0",
            "id": id.unwrap_or(Value::Null),
            "error": { "code": code, "message": message },
        }),
    )
}
