use std::collections::BTreeMap;
use std::process::Stdio;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use serde_json::{json, Value};
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader, Lines};
use tokio::process::{Child, ChildStdin, ChildStdout, Command};

use super::format::is_valid_var_name;
use super::types::{McpServerRecord, McpToolInfo};

const PROTOCOL_VERSION: &str = "2024-11-05";

pub fn resolve_env_template(raw: &str) -> Result<String, String> {
    let mut out = String::with_capacity(raw.len());
    let mut rest = raw;
    while let Some(pos) = rest.find("${") {
        out.push_str(&rest[..pos]);
        let after = &rest[pos + 2..];
        if let Some(end) = after.find('}') {
            let var = &after[..end];
            if is_valid_var_name(var) {
                let val = std::env::var(var)
                    .map_err(|_| format!("环境变量 {var} 未在系统中设置，无法连接该 MCP"))?;
                out.push_str(&val);
                rest = &after[end + 1..];
                continue;
            }
        }
        out.push_str("${");
        rest = after;
    }
    out.push_str(rest);
    Ok(out)
}

pub fn resolve_string_map(map: &BTreeMap<String, String>) -> Result<BTreeMap<String, String>, String> {
    let mut out = BTreeMap::new();
    for (k, v) in map {
        out.insert(k.clone(), resolve_env_template(v)?);
    }
    Ok(out)
}

pub fn parse_tools_result(result: &Value) -> Vec<McpToolInfo> {
    let Some(items) = result.get("tools").and_then(Value::as_array) else {
        return Vec::new();
    };
    items
        .iter()
        .filter_map(|item| {
            let name = item.get("name").and_then(Value::as_str)?.trim().to_string();
            if name.is_empty() {
                return None;
            }
            let description = item
                .get("description")
                .and_then(Value::as_str)
                .unwrap_or("")
                .trim()
                .to_string();
            let input_schema = item.get("inputSchema").cloned();
            Some(McpToolInfo {
                name,
                description,
                input_schema,
            })
        })
        .collect()
}

pub struct StdioClient {
    pub config_hash: String,
    pub pid: Option<u32>,
    child: Child,
    stdin: ChildStdin,
    lines: Lines<BufReader<ChildStdout>>,
    next_id: AtomicU64,
    last_stderr: Arc<Mutex<String>>,
}

impl StdioClient {
    pub async fn spawn(
        server: &McpServerRecord,
        config_hash: String,
        init_timeout: Duration,
    ) -> Result<Self, String> {
        let resolved_args: Vec<String> = server
            .args
            .iter()
            .map(|a| resolve_env_template(a))
            .collect::<Result<_, _>>()?;
        let resolved_env = resolve_string_map(&server.env)?;

        let mut cmd = build_stdio_command(&server.command, &resolved_args);
        if !server.cwd.trim().is_empty() {
            cmd.current_dir(server.cwd.trim());
        }
        for (k, v) in resolved_env {
            cmd.env(k, v);
        }
        cmd.stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .kill_on_drop(true);

        let mut child = cmd
            .spawn()
            .map_err(|e| format!("启动 MCP 进程「{}」失败：{e}", server.command))?;
        let pid = child.id();
        let stdin = child
            .stdin
            .take()
            .ok_or_else(|| "无法打开 MCP 子进程 stdin".to_string())?;
        let stdout = child
            .stdout
            .take()
            .ok_or_else(|| "无法打开 MCP 子进程 stdout".to_string())?;
        let last_stderr = Arc::new(Mutex::new(String::new()));
        if let Some(stderr) = child.stderr.take() {
            let sink = Arc::clone(&last_stderr);
            tokio::spawn(async move {
                let mut reader = BufReader::new(stderr).lines();
                while let Ok(Some(line)) = reader.next_line().await {
                    let trimmed = line.trim();
                    if !trimmed.is_empty() {
                        if let Ok(mut guard) = sink.lock() {
                            *guard = trimmed.chars().take(240).collect();
                        }
                    }
                }
            });
        }

        let mut client = Self {
            config_hash,
            pid,
            child,
            stdin,
            lines: BufReader::new(stdout).lines(),
            next_id: AtomicU64::new(1),
            last_stderr,
        };
        if let Err(err) = client.initialize(init_timeout).await {
            client.terminate().await;
            return Err(err);
        }
        Ok(client)
    }

    pub fn is_alive(&mut self) -> bool {
        matches!(self.child.try_wait(), Ok(None))
    }

    async fn initialize(&mut self, timeout: Duration) -> Result<(), String> {
        let params = json!({
            "protocolVersion": PROTOCOL_VERSION,
            "capabilities": {},
            "clientInfo": {
                "name": "jolu-mcp-hub",
                "version": env!("CARGO_PKG_VERSION"),
            }
        });
        let _ = self.request("initialize", params, timeout).await?;
        let note = json!({
            "jsonrpc": "2.0",
            "method": "notifications/initialized"
        });
        self.write_json_line(&note).await?;
        Ok(())
    }

    pub async fn list_tools(&mut self, timeout: Duration) -> Result<Vec<McpToolInfo>, String> {
        let result = self.request("tools/list", json!({}), timeout).await?;
        Ok(parse_tools_result(&result))
    }

    pub async fn call_tool(
        &mut self,
        tool_name: &str,
        arguments: Value,
        timeout: Duration,
    ) -> Result<Value, String> {
        let params = json!({
            "name": tool_name,
            "arguments": arguments,
        });
        self.request("tools/call", params, timeout).await
    }

    async fn request(&mut self, method: &str, params: Value, timeout: Duration) -> Result<Value, String> {
        let id = self.next_id.fetch_add(1, Ordering::Relaxed);
        let payload = json!({
            "jsonrpc": "2.0",
            "id": id,
            "method": method,
            "params": params,
        });
        self.write_json_line(&payload).await?;

        let read_fut = async {
            while let Some(line) = self
                .lines
                .next_line()
                .await
                .map_err(|e| format!("读取 MCP 进程响应失败：{e}"))?
            {
                let trimmed = line.trim();
                if trimmed.is_empty() || !trimmed.starts_with('{') {
                    continue;
                }
                let Ok(msg) = serde_json::from_str::<Value>(trimmed) else {
                    continue;
                };
                if msg.get("id").and_then(Value::as_u64) != Some(id) {
                    continue;
                }
                if let Some(err) = msg.get("error") {
                    let message = err
                        .get("message")
                        .and_then(Value::as_str)
                        .unwrap_or("MCP 返回协议错误");
                    return Err(message.to_string());
                }
                return Ok(msg.get("result").cloned().unwrap_or_else(|| json!({})));
            }
            let detail = self
                .last_stderr
                .lock()
                .ok()
                .map(|g| g.clone())
                .filter(|s| !s.is_empty());
            match detail {
                Some(stderr) => Err(format!("MCP 进程已提前退出：{stderr}")),
                None => Err("MCP 进程已提前退出（未返回响应）".into()),
            }
        };

        tokio::time::timeout(timeout, read_fut)
            .await
            .map_err(|_| format!("MCP 请求 {method} 超时（{} 秒）", timeout.as_secs()))?
    }

    async fn write_json_line(&mut self, payload: &Value) -> Result<(), String> {
        let mut line = serde_json::to_string(payload).map_err(|e| e.to_string())?;
        line.push('\n');
        self.stdin
            .write_all(line.as_bytes())
            .await
            .map_err(|e| format!("写入 MCP 进程 stdin 失败：{e}"))?;
        self.stdin
            .flush()
            .await
            .map_err(|e| format!("刷新 MCP 进程 stdin 失败：{e}"))?;
        Ok(())
    }

    pub async fn terminate(&mut self) {
        if let Some(pid) = self.pid {
            kill_process_tree(pid);
        }
        let _ = self.child.kill().await;
    }
}

impl Drop for StdioClient {
    fn drop(&mut self) {
        if let Some(pid) = self.pid {
            kill_process_tree(pid);
        }
    }
}

fn build_stdio_command(program: &str, args: &[String]) -> Command {
    #[cfg(windows)]
    {
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        let lower = program.trim().to_ascii_lowercase();
        let needs_cmd = lower.ends_with(".cmd")
            || lower.ends_with(".bat")
            || matches!(lower.as_str(), "npx" | "npm" | "pnpm" | "yarn" | "uvx");
        if needs_cmd {
            let mut cmd = Command::new("cmd.exe");
            cmd.arg("/D").arg("/S").arg("/C").arg(program).args(args);
            cmd.creation_flags(CREATE_NO_WINDOW);
            return cmd;
        }
        let mut cmd = Command::new(program);
        cmd.args(args);
        cmd.creation_flags(CREATE_NO_WINDOW);
        cmd
    }
    #[cfg(not(windows))]
    {
        let mut cmd = Command::new(program);
        cmd.args(args);
        cmd
    }
}

pub fn kill_process_tree(pid: u32) {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        let _ = std::process::Command::new("taskkill")
            .args(["/PID", &pid.to_string(), "/T", "/F"])
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .creation_flags(CREATE_NO_WINDOW)
            .status();
    }
    #[cfg(not(windows))]
    {
        let _ = pid;
    }
}

pub async fn http_list_tools(
    server: &McpServerRecord,
    timeout: Duration,
) -> Result<Vec<McpToolInfo>, String> {
    let url = resolve_env_template(&server.url)?;
    let headers = resolve_string_map(&server.headers)?;
    let client = reqwest::Client::builder()
        .timeout(timeout)
        .build()
        .map_err(|e| format!("初始化 HTTP 客户端失败：{e}"))?;
    let session_id = http_initialize(&client, &url, &headers).await?;
    let result = http_rpc(
        &client,
        &url,
        &headers,
        session_id.as_deref(),
        2,
        "tools/list",
        json!({}),
    )
    .await?;
    Ok(parse_tools_result(&result))
}

pub async fn http_call_tool(
    server: &McpServerRecord,
    tool_name: &str,
    arguments: Value,
    timeout: Duration,
) -> Result<Value, String> {
    let url = resolve_env_template(&server.url)?;
    let headers = resolve_string_map(&server.headers)?;
    let client = reqwest::Client::builder()
        .timeout(timeout)
        .build()
        .map_err(|e| format!("初始化 HTTP 客户端失败：{e}"))?;
    let session_id = http_initialize(&client, &url, &headers).await?;
    http_rpc(
        &client,
        &url,
        &headers,
        session_id.as_deref(),
        2,
        "tools/call",
        json!({ "name": tool_name, "arguments": arguments }),
    )
    .await
}

async fn http_initialize(
    client: &reqwest::Client,
    url: &str,
    headers: &BTreeMap<String, String>,
) -> Result<Option<String>, String> {
    let payload = json!({
        "jsonrpc": "2.0",
        "id": 1,
        "method": "initialize",
        "params": {
            "protocolVersion": PROTOCOL_VERSION,
            "capabilities": {},
            "clientInfo": { "name": "jolu-mcp-hub", "version": env!("CARGO_PKG_VERSION") }
        }
    });
    let mut req = client
        .post(url)
        .header("Accept", "application/json, text/event-stream")
        .header("Content-Type", "application/json");
    for (k, v) in headers {
        req = req.header(k.as_str(), v.as_str());
    }
    let resp = req
        .json(&payload)
        .send()
        .await
        .map_err(|e| format!("连接远程 MCP 失败：{e}"))?;
    let status = resp.status();
    let session_id = resp
        .headers()
        .get("mcp-session-id")
        .and_then(|v| v.to_str().ok())
        .map(str::to_string);
    let body = resp.text().await.map_err(|e| format!("读取远程响应失败：{e}"))?;
    if !status.is_success() {
        return Err(format!("远程 MCP 握手失败（HTTP {}）：{}", status.as_u16(), preview_err(&body)));
    }
    let _ = parse_rpc_payload(&body)?;

    // notifications/initialized（忽略 202/204）
    let mut notify = client
        .post(url)
        .header("Accept", "application/json, text/event-stream")
        .header("Content-Type", "application/json");
    if let Some(sid) = session_id.as_deref() {
        notify = notify.header("Mcp-Session-Id", sid);
    }
    for (k, v) in headers {
        notify = notify.header(k.as_str(), v.as_str());
    }
    let _ = notify
        .json(&json!({"jsonrpc": "2.0", "method": "notifications/initialized"}))
        .send()
        .await;
    Ok(session_id)
}

async fn http_rpc(
    client: &reqwest::Client,
    url: &str,
    headers: &BTreeMap<String, String>,
    session_id: Option<&str>,
    id: u64,
    method: &str,
    params: Value,
) -> Result<Value, String> {
    let mut req = client
        .post(url)
        .header("Accept", "application/json, text/event-stream")
        .header("Content-Type", "application/json");
    if let Some(sid) = session_id {
        req = req.header("Mcp-Session-Id", sid);
    }
    for (k, v) in headers {
        req = req.header(k.as_str(), v.as_str());
    }
    let resp = req
        .json(&json!({"jsonrpc": "2.0", "id": id, "method": method, "params": params}))
        .send()
        .await
        .map_err(|e| format!("远程 MCP 调用 {method} 失败：{e}"))?;
    let status = resp.status();
    let body = resp.text().await.map_err(|e| format!("读取远程响应失败：{e}"))?;
    if !status.is_success() {
        return Err(format!("远程 MCP 返回 HTTP {}：{}", status.as_u16(), preview_err(&body)));
    }
    parse_rpc_payload(&body)
}

fn parse_rpc_payload(body: &str) -> Result<Value, String> {
    let trimmed = body.trim();
    if trimmed.is_empty() {
        return Ok(json!({}));
    }
    let msg: Value = if trimmed.starts_with('{') {
        serde_json::from_str(trimmed).map_err(|e| format!("远程 MCP JSON 无效：{e}"))?
    } else {
        let mut found = None;
        for line in trimmed.lines() {
            if let Some(data) = line.strip_prefix("data:").map(str::trim) {
                if data.starts_with('{') {
                    if let Ok(val) = serde_json::from_str::<Value>(data) {
                        if val.get("result").is_some() || val.get("error").is_some() {
                            found = Some(val);
                            break;
                        }
                    }
                }
            }
        }
        found.ok_or_else(|| "远程 MCP 未返回有效的 JSON-RPC 响应".to_string())?
    };
    if let Some(err) = msg.get("error") {
        let message = err
            .get("message")
            .and_then(Value::as_str)
            .unwrap_or("远程 MCP 返回协议错误");
        return Err(message.to_string());
    }
    Ok(msg.get("result").cloned().unwrap_or_else(|| json!({})))
}

fn preview_err(body: &str) -> String {
    let flat: String = body.split_whitespace().collect::<Vec<_>>().join(" ");
    flat.chars().take(160).collect()
}
