/// 上游错误体里给人看的短消息：`{"message":…}` 或 OpenAI 形态的 `{"error":{"message":…}}`。
/// 超过 120 字、空串、或不是对象都不取——宁可用通用文案，也不把整页 HTML 塞进提示。
pub fn upstream_message(body: &str) -> Option<String> {
    let body: serde_json::Value = serde_json::from_str(body).ok()?;
    let message = body
        .get("message")
        .and_then(|value| value.as_str())
        .or_else(|| body.get("error").and_then(|error| error.get("message")).and_then(|value| value.as_str()))?;
    let message = message.trim();
    (!message.is_empty() && message.chars().count() <= 120).then(|| message.to_string())
}

/// new-api 系中转站的非对话接口类型：生图、视频、向量、重排模型混进代码模型池只会报错。
const NON_CHAT_ENDPOINT_TYPES: &[&str] = &[
    "image-generation",
    "openai-video",
    "embeddings",
    "jina-rerank",
];

/// 常见的 Anthropic / 编程套餐兼容子路径；主地址 `/v1/models` 返回 404/405 时按长度降序剥离重试。
const KNOWN_COMPAT_SUFFIXES: &[&str] = &[
    "/api/claudecode",
    "/api/anthropic",
    "/apps/anthropic",
    "/api/coding",
    "/claudecode",
    "/anthropic",
    "/step_plan",
    "/coding",
    "/claude",
];

fn is_non_chat_model(entry: &serde_json::Value) -> bool {
    entry
        .get("supported_endpoint_types")
        .and_then(|v| v.as_array())
        .and_then(|arr| arr.first())
        .and_then(|v| v.as_str())
        .is_some_and(|kind| NON_CHAT_ENDPOINT_TYPES.contains(&kind))
}

fn push_unique_model(ids: &mut Vec<String>, id: &str) {
    let trimmed = id.trim();
    if !trimmed.is_empty() && !ids.iter().any(|existing| existing == trimmed) {
        ids.push(trimmed.to_string());
    }
}

/// 从 `/v1/models` 或目录响应中提取模型 ID（去重、保序、滤除非对话模型）。
/// 优先读 `data[].id`（OpenAI / Anthropic / new-api），若无则兼容 `models[].slug|id|name`（Gemini / Codex）。
pub fn extract_model_ids(body: &serde_json::Value) -> Vec<String> {
    let mut ids = Vec::new();
    if let Some(items) = body.get("data").and_then(|d| d.as_array()) {
        for item in items {
            if is_non_chat_model(item) {
                continue;
            }
            if let Some(id) = item.get("id").and_then(|v| v.as_str()) {
                push_unique_model(&mut ids, id);
            }
        }
    }
    if !ids.is_empty() {
        return ids;
    }
    if let Some(items) = body.get("models").and_then(|m| m.as_array()) {
        for item in items {
            let candidate = ["slug", "id"]
                .iter()
                .find_map(|k| item.get(*k).and_then(|v| v.as_str()).filter(|s| !s.trim().is_empty()))
                .or_else(|| {
                    item.get("name")
                        .and_then(|v| v.as_str())
                        .and_then(|s| s.strip_prefix("models/"))
                        .filter(|s| !s.trim().is_empty())
                });
            if let Some(id) = candidate {
                push_unique_model(&mut ids, id);
            }
        }
    }
    ids
}

/// 构造模型列表候选地址：首选标准 `models_endpoint`，遇到兼容子路径（如 `/api/anthropic`、`/coding`）
/// 时追加剥离后缀后的 `/v1/models` 与 `/models`，仅在 404/405 时顺序回退（同源、不跟随重定向）。
pub fn models_url_candidates(base_url: &str, protocol: &str) -> Result<Vec<String>, String> {
    let primary = models_endpoint(base_url, protocol, None)?;
    let mut out = vec![primary];
    let mut push = |url: String| {
        if !out.contains(&url) {
            out.push(url);
        }
    };
    let trimmed = base_url.trim().trim_end_matches('/');
    let lower = trimmed.to_ascii_lowercase();
    for suffix in KNOWN_COMPAT_SUFFIXES {
        if lower.ends_with(suffix) {
            let stripped = trimmed[..trimmed.len() - suffix.len()].trim_end_matches('/');
            if let Ok(url) = api_endpoint(stripped, "openai", "/models") {
                push(url);
            }
            if !stripped.ends_with("/models") {
                push(format!("{stripped}/models"));
            }
            break;
        }
    }
    if !trimmed.ends_with("/models") {
        push(format!("{trimmed}/models"));
    }
    Ok(out)
}

/// 「获取模型」（画布 18）：从网关拉取可用模型列表。
/// Claude 与 Anthropic 兼容的自定义供应商走 x-api-key + anthropic-version，OpenAI 兼容网关走 Bearer；
/// 主地址返回 404/405 时按兼容候选列表顺序回退。
pub fn fetch_models(platform: &str, protocol: Option<&str>, base_url: &str, secret: &str) -> Result<Vec<String>, String> {
    if platform == "croli" || crate::croli_quota::is_croli_gateway_base(base_url) {
        return crate::croli_quota::fetch_models_blocking(secret);
    }
    let protocol = auth_protocol(platform, protocol);
    let candidates = models_url_candidates(base_url, protocol)?;
    let client = keyed_client(10)?;
    let mut last_err: Option<String> = None;

    for (idx, url) in candidates.iter().enumerate() {
        let resp = apply_auth(client.get(url), protocol, secret)
            .send()
            .map_err(|e| format!("无法连接网关：{}", e.without_url()))?;
        let status = resp.status();
        if status.is_redirection() {
            return Err(redirect_error(status));
        }
        if !status.is_success() {
            let detail = upstream_message(&resp.text().unwrap_or_default());
            let err = match detail {
                Some(message) => format!("获取模型失败：HTTP {status}（{message}），请检查 Key 与地址"),
                None => format!("获取模型失败：HTTP {status}，请检查 Key 与地址"),
            };
            if matches!(status.as_u16(), 404 | 405) && idx + 1 < candidates.len() {
                last_err = Some(err);
                continue;
            }
            return Err(err);
        }
        let Ok(body) = resp.json::<serde_json::Value>() else {
            if idx + 1 < candidates.len() {
                last_err = Some("响应解析失败：返回的不是有效 JSON".into());
                continue;
            }
            return Err("响应解析失败：网关返回的不是有效 JSON".into());
        };
        let ids = extract_model_ids(&body);
        if !ids.is_empty() {
            return Ok(ids);
        }
        if idx + 1 < candidates.len() {
            last_err = Some("网关返回了空模型列表".into());
            continue;
        }
        return Err("网关返回了空模型列表".into());
    }

    Err(last_err.unwrap_or_else(|| "网关返回了空模型列表".into()))
}

/// 「获取强度」已移除：思考强度没有网关端点，由用户按模型直接选择
/// off/low/medium/high（与请求日志 effort 列同口径），无需网络请求。

/// {base} → {base}/v1/models[/{model}]。用户可能填 https://gw.test
/// 或已带 /v1 的地址，两种都归一；仅接受 HTTP(S)。
/// {base} → {base}/v1/models[/{model}]。用户可能填 https://gw.test
/// 或已带 /v1 的地址，两种都归一；仅接受 HTTP(S)。
/// 「获取模型」与「获取强度」（effort_map）共用。
pub fn models_endpoint(base_url: &str, protocol: &str, model: Option<&str>) -> Result<String, String> {
    let tail = match model {
        Some(m) => format!("/models/{m}"),
        None => "/models".to_string(),
    };
    api_endpoint(base_url, protocol, &tail)
}

/// {base} → {base}/v1{tail}；已带 /v1（或 Gemini 的 /openai）时直接拼接。仅接受 HTTP(S)。
/// OpenAI 兼容地址以 /v<数字> 结尾（智谱 /paas/v4、火山 /api/v3 等）视为已带版本，不再补 /v1；
/// Anthropic 兼容保持只认 /v1 的规则。
pub fn api_endpoint(base_url: &str, protocol: &str, tail: &str) -> Result<String, String> {
    let trimmed = base_url.trim().trim_end_matches('/');
    let parsed = reqwest::Url::parse(trimmed).map_err(|_| "网关地址格式无效".to_string())?;
    if !matches!(parsed.scheme(), "http" | "https") {
        return Err("网关地址必须使用 HTTP 或 HTTPS".into());
    }
    let versioned = protocol != "anthropic" && trimmed.rsplit('/').next().is_some_and(|last| {
        last.len() > 1 && last.starts_with('v') && last[1..].bytes().all(|b| b.is_ascii_digit())
    });
    // Gemini 的 OpenAI 兼容地址以 /openai 结尾，模型列表直接挂在其下（/v1beta/openai/models）
    if versioned || trimmed.ends_with("/v1") || trimmed.ends_with("/openai") {
        Ok(format!("{trimmed}{tail}"))
    } else {
        Ok(format!("{trimmed}/v1{tail}"))
    }
}

/// 「验证模型」（画板 27「接口不支持模型列表」）：模型接口不可用、用户手填模型 ID 时，
/// 由用户确认后发送**一次**最小请求（max_tokens = 1）确认地址、密钥与模型可用。可能产生少量 API 用量，
/// 只在用户点击并确认后调用；Key 只用于本次请求，错误信息不回显 Key。
pub fn verify_model(protocol: &str, base_url: &str, secret: &str, model: &str) -> Result<(), String> {
    let model = model.trim();
    if model.is_empty() {
        return Err("请填写模型 ID".into());
    }
    let anthropic = protocol == "anthropic";
    let protocol = if anthropic { "anthropic" } else { "openai" };
    let url = api_endpoint(base_url, protocol, if anthropic { "/messages" } else { "/chat/completions" })?;
    let body = serde_json::json!({ "model": model, "max_tokens": 1, "messages": [{ "role": "user", "content": "ping" }] });
    let resp = apply_auth(keyed_client(30)?.post(&url), protocol, secret)
        .json(&body)
        .send()
        .map_err(|e| format!("无法连接服务：{}", e.without_url()))?;
    let status = resp.status();
    if status.is_success() {
        return Ok(());
    }
    if status.is_redirection() {
        return Err(redirect_error(status));
    }
    // 服务返回的错误说明（截断）有助于判断是模型 ID 还是参数问题；服务若回显了 Key，先打码
    let detail = resp.json::<serde_json::Value>().ok()
        .and_then(|v| v.pointer("/error/message").and_then(|m| m.as_str()).map(str::to_string))
        .map(|m| if secret.is_empty() { m } else { m.replace(secret, "****") })
        .map(|m| format!("：{}", m.chars().take(160).collect::<String>()))
        .unwrap_or_default();
    Err(match status.as_u16() {
        401 | 403 => format!("验证失败：HTTP {status}，API Key 无效或没有该模型的权限{detail}"),
        404 => format!("验证失败：HTTP {status}，服务未找到该模型或接口，请检查模型 ID 与 Base URL{detail}"),
        429 => format!("验证失败：HTTP {status}，服务限流或额度不足，请稍后再试{detail}"),
        _ => format!("验证失败：HTTP {status}{detail}"),
    })
}

/// 带 Key 请求用的客户端：**不跟随重定向**。reqwest 跨主机跳转只删 Authorization 等头、不删 x-api-key，
/// https 跳到同主机 http 时还会明文发出 Key（先例：provider_key.rs、quota.rs）。
pub fn keyed_client(timeout_secs: u64) -> Result<reqwest::blocking::Client, String> {
    // 代理按应用联网方式（任务 2.3）
    crate::net::blocking_builder()
        .timeout(std::time::Duration::from_secs(timeout_secs))
        .redirect(reqwest::redirect::Policy::none())
        .build()
        .map_err(|e| e.without_url().to_string())
}

/// 3xx 一律不跟随，也不回显 Location（目标地址可能带凭证）
pub fn redirect_error(status: reqwest::StatusCode) -> String {
    format!("服务返回重定向（HTTP {status}），请填写最终地址")
}

/// 自定义供应商更换 API Key 时必须同时带上模型：后端校验只看「有模型」（D-11），
/// 新 Key 的可达性由前端用新 Key 获取模型或「验证模型」保证（画板 27）。
pub fn check_custom_key_change(platform: &str, model: Option<&str>) -> Result<(), String> {
    if platform != "custom" || model.is_some_and(|m| !m.trim().is_empty()) {
        return Ok(());
    }
    Err("自定义供应商更换 API Key 后，请在「编辑」中用新密钥重新获取模型或验证手填模型，再保存".into())
}

/// 鉴权协议：Claude 固定为 anthropic；其他平台按保存的协议，未记录时按 OpenAI 兼容。
pub fn auth_protocol(platform: &str, protocol: Option<&str>) -> &'static str {
    if platform == "claude" || protocol == Some("anthropic") { "anthropic" } else { "openai" }
}

/// 鉴权头：anthropic 走 x-api-key + anthropic-version，其余（OpenAI 兼容）走 Bearer。
pub fn apply_auth(req: reqwest::blocking::RequestBuilder, protocol: &str, secret: &str) -> reqwest::blocking::RequestBuilder {
    if protocol == "anthropic" {
        req.header("x-api-key", secret).header("anthropic-version", "2023-06-01")
    } else {
        req.header("Authorization", format!("Bearer {secret}"))
    }
}
