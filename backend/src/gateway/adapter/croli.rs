//! Croli 订阅适配器（路线 A）：使用一次性导入换取的独立 `csk_` 网关 Key 直连 `https://ds.croli.net/v1`。
//!
//! 特点：
//! - 零提示词注入，messages / system / tools 原样透传；
//! - 流式请求缺省补 `stream_options.include_usage: true` 以回传真实 Token 用量；
//! - 所有上游请求附带完整浏览器 User-Agent（避免 403 TM.00000001）；
//! - 模型查询遇到 401 且存在 Clerk refresh_token 时自动单飞续期并重新换取网关 Key。

use std::sync::Arc;

use axum::{
    body::Bytes,
    http::{HeaderMap, Method, StatusCode},
    response::Response,
};

use crate::{
    croli_browser_auth::Session,
    croli_quota::{
        self, CLERK_CLIENT_ID, CLERK_TOKEN_URL, GATEWAY_BASE, OFFICIAL_UA, RELAY_SEARCH_URL,
    },
    gateway::{
        route::PoolEntry,
        wire::{error_response, CallerProtocol},
    },
    provider_browser_auth::{self, Credential},
    proxy::ProxyDeps,
};

fn bound(conn: &rusqlite::Connection, id: &str) -> Result<(String, Session), String> {
    let secret = crate::gateway::subscription::ConnectionSecretStore::auth_secret(
        conn,
        id,
        "croli",
        "所选 Croli 账号缺少授权，请重新从本机导入",
    )?;
    let Credential::Croli { session } = provider_browser_auth::load(id, "croli", &secret)? else {
        return Err("Croli 授权类型不匹配".into());
    };
    if session.gateway_key.trim().is_empty() {
        return Err("Croli 网关 Key 缺失，请重新导入登录态".into());
    }
    Ok((secret, session))
}

async fn refresh_gateway_key(deps: &Arc<ProxyDeps>, id: &str) -> Result<String, String> {
    let _guard = crate::gateway::subscription::lock(id).await;
    let (secret, mut session) = {
        let conn = deps.db.lock().map_err(|_| "无法读取 Croli 授权")?;
        bound(&conn, id)?
    };
    let mut refresh = session
        .refresh_token
        .clone()
        .filter(|s| !s.trim().is_empty())
        .ok_or_else(|| "Croli 网关 Key 已失效且无刷新凭据，请重新导入登录态".to_string())?;

    let mut renewed = clerk_refresh_once(&deps.client, &refresh).await;
    if let Err((true, _)) = &renewed {
        if let Some(desktop_rt) = croli_quota::desktop_refresh_for_user(&session.user_id, &refresh) {
            refresh = desktop_rt;
            renewed = clerk_refresh_once(&deps.client, &refresh).await;
        }
    }
    let (jwt, next_rt, expires_at) = renewed.map_err(|(_, msg)| msg)?;
    if !session.user_id.is_empty()
        && croli_quota::jwt_sub(&jwt).as_deref() != Some(session.user_id.as_str())
    {
        return Err("Croli 刷新后的账号身份不一致，已停止更新".into());
    }
    let relay_resp = deps
        .client
        .get(RELAY_SEARCH_URL)
        .header("user-agent", OFFICIAL_UA)
        .header("accept", "application/json")
        .bearer_auth(&jwt)
        .send()
        .await
        .map_err(|_| "Croli 刷新后重新换取网关 Key 失败")?;
    if !relay_resp.status().is_success() {
        return Err(format!("Croli 换取网关 Key 失败（HTTP {}）", relay_resp.status().as_u16()));
    }
    let relay_json: serde_json::Value = relay_resp
        .json()
        .await
        .map_err(|_| "Croli 资源接口响应无效")?;
    let (new_key, _) = croli_quota::select_relay_key(&relay_json)?;

    session.gateway_key = new_key.clone();
    session.access_token = Some(jwt);
    if let Some(nr) = next_rt {
        session.refresh_token = Some(nr);
    } else {
        session.refresh_token = Some(refresh);
    }
    session.expires_at = Some(expires_at);

    let conn = deps.db.lock().map_err(|_| "无法保存 Croli 刷新后的授权")?;
    provider_browser_auth::refresh_bound(
        &conn,
        id,
        "croli",
        &secret,
        &Credential::Croli { session },
    )?;
    Ok(new_key)
}

async fn clerk_refresh_once(
    client: &reqwest::Client,
    refresh_token: &str,
) -> Result<(String, Option<String>, i64), (bool, String)> {
    let resp = client
        .post(CLERK_TOKEN_URL)
        .header("user-agent", OFFICIAL_UA)
        .header("accept", "application/json")
        .form(&[
            ("grant_type", "refresh_token"),
            ("client_id", CLERK_CLIENT_ID),
            ("refresh_token", refresh_token),
        ])
        .send()
        .await
        .map_err(|_| (false, "Clerk 刷新连接失败".to_string()))?;
    let status = resp.status();
    let body: serde_json::Value = resp.json().await.unwrap_or(serde_json::Value::Null);
    if !status.is_success() {
        let invalid_grant = body.get("error").and_then(|v| v.as_str()) == Some("invalid_grant");
        return Err((
            invalid_grant,
            format!("Croli 会话续期失败（HTTP {}）", status.as_u16()),
        ));
    }
    let access = croli_quota::clean_secret(body.get("access_token").and_then(|v| v.as_str()))
        .ok_or_else(|| (false, "Clerk 刷新响应缺少 access_token".to_string()))?;
    let expires_in = body
        .get("expires_in")
        .and_then(|v| v.as_i64())
        .filter(|n| *n > 0)
        .ok_or_else(|| (false, "Clerk 刷新响应缺少有效 expires_in".to_string()))?;
    let next_rt = croli_quota::clean_secret(body.get("refresh_token").and_then(|v| v.as_str()));
    let expires_at = chrono::Utc::now().timestamp_millis() + expires_in * 1000;
    Ok((access, next_rt, expires_at))
}

async fn fetch_models_with_key(client: &reqwest::Client, key: &str, url: &str) -> Result<Vec<String>, (u16, String)> {
    let resp = client
        .get(url)
        .header("user-agent", OFFICIAL_UA)
        .header("accept", "application/json")
        .bearer_auth(key)
        .send()
        .await
        .map_err(|_| (503, "Croli 模型目录查询失败".to_string()))?;
    let status = resp.status().as_u16();
    if !(200..300).contains(&status) {
        return Err((status, format!("Croli 模型目录返回 HTTP {status}")));
    }
    let body: serde_json::Value = resp
        .json()
        .await
        .map_err(|_| (502, "Croli 模型列表不是有效 JSON".to_string()))?;
    croli_quota::extract_live_models(&body).map_err(|e| (502, e))
}

/// 实时拉取 Croli 订阅账号可用模型（401 时自动用 Clerk 刷新并重新换 Key 重试一次）。
pub(crate) async fn models(deps: &Arc<ProxyDeps>, id: &str) -> Result<Vec<String>, String> {
    let key = {
        let conn = deps.db.lock().map_err(|_| "无法读取 Croli 授权")?;
        bound(&conn, id)?.1.gateway_key
    };
    let url = format!("{GATEWAY_BASE}/models");
    match fetch_models_with_key(&deps.client, &key, &url).await {
        Ok(list) => Ok(list),
        Err((401, _)) => {
            let refreshed = refresh_gateway_key(deps, id).await?;
            fetch_models_with_key(&deps.client, &refreshed, &url)
                .await
                .map_err(|(_, msg)| msg)
        }
        Err((_, msg)) => Err(msg),
    }
}

/// 仅对流式请求补 `stream_options.include_usage: true`，不碰 messages / system / tools。
pub(crate) fn ensure_stream_usage(body: &[u8]) -> Bytes {
    let Ok(mut val) = serde_json::from_slice::<serde_json::Value>(body) else {
        return Bytes::copy_from_slice(body);
    };
    if val.get("stream").and_then(|v| v.as_bool()) != Some(true) {
        return Bytes::copy_from_slice(body);
    }
    let already = val
        .pointer("/stream_options/include_usage")
        .and_then(|v| v.as_bool())
        == Some(true);
    if already {
        return Bytes::copy_from_slice(body);
    }
    let Some(obj) = val.as_object_mut() else {
        return Bytes::copy_from_slice(body);
    };
    let opts = obj
        .entry("stream_options")
        .or_insert_with(|| serde_json::json!({}));
    if let Some(map) = opts.as_object_mut() {
        map.insert("include_usage".into(), serde_json::Value::Bool(true));
    }
    serde_json::to_vec(&val)
        .map(Bytes::from)
        .unwrap_or_else(|_| Bytes::copy_from_slice(body))
}

/// 转发 OpenAI Chat 请求到 `https://ds.croli.net/v1/chat/completions`（Anthropic/Responses 已由 registry 双向转换）。
pub(crate) async fn forward(
    deps: Arc<ProxyDeps>,
    entry: &PoolEntry,
    protocol: CallerProtocol,
    body: Bytes,
) -> Response {
    if protocol != CallerProtocol::Chat {
        return error_response(StatusCode::BAD_REQUEST, "Croli 网关仅接受 OpenAI Chat 负载");
    }
    let key = {
        let conn = match deps.db.lock() {
            Ok(c) => c,
            Err(_) => return error_response(StatusCode::SERVICE_UNAVAILABLE, "网关数据库暂不可用"),
        };
        match bound(&conn, &entry.connection_id) {
            Ok((_, session)) => session.gateway_key,
            Err(reason) => return error_response(StatusCode::UNAUTHORIZED, &reason),
        }
    };
    let value: serde_json::Value = match serde_json::from_slice(&body) {
        Ok(v) => v,
        Err(_) => return error_response(StatusCode::BAD_REQUEST, "请求格式无效"),
    };
    let Some(raw_model) = value["model"].as_str() else {
        return error_response(StatusCode::BAD_REQUEST, "请求缺少模型");
    };
    let model = raw_model.split_once('/').map_or(raw_model, |(_, m)| m).trim();
    if model.is_empty() {
        return error_response(StatusCode::BAD_REQUEST, "请选择来源和模型");
    }
    let body = ensure_stream_usage(&body);
    let mut target = entry.clone();
    target.base_url = Some(GATEWAY_BASE.into());
    target.secret = Some(key);
    target.protocol = "openai".into();

    let mut headers = HeaderMap::new();
    headers.insert("content-type", axum::http::HeaderValue::from_static("application/json"));
    headers.insert("accept", axum::http::HeaderValue::from_static("application/json"));
    headers.insert("user-agent", axum::http::HeaderValue::from_static(OFFICIAL_UA));

    super::direct::forward(
        deps,
        &target,
        model.to_string(),
        Method::POST,
        "/chat/completions",
        &headers,
        body,
    )
    .await
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn ensure_stream_usage_only_touches_streaming_requests() {
        let non_stream = json!({"model": "DeepSeek-V4.1-Flash", "stream": false, "messages": [{"role": "user", "content": "hi"}]});
        let raw = non_stream.to_string();
        let out = ensure_stream_usage(raw.as_bytes());
        assert_eq!(out.as_ref(), raw.as_bytes());

        let stream = json!({"model": "DeepSeek-V4.1-Flash", "stream": true, "messages": [{"role": "user", "content": "hi"}], "tools": [{"type": "function"}]});
        let out2 = ensure_stream_usage(stream.to_string().as_bytes());
        let parsed: serde_json::Value = serde_json::from_slice(&out2).unwrap();
        assert_eq!(parsed["stream_options"]["include_usage"], true);
        assert_eq!(parsed["messages"], stream["messages"]);
        assert_eq!(parsed["tools"], stream["tools"]);
    }
}
