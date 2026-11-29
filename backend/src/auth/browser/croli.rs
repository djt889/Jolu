//! Croli 浏览器 OAuth 2.0（Clerk PKCE + 本机回环回调）与加密会话快照。
//!
//! - 每个账号独立完成 Clerk OAuth 授权，获得独立 `refresh_token`、按 `user_id` 注册的 P-256 设备与 `csk_` 网关 Key；
//! - 不读写 Croli 桌面客户端的 `auth.json`，多个 Croli 账号互不覆盖、互不串号；
//! - 凭据仅在 Rust 后端保存与解封，绝不返回给前端或写入日志。

use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use ring::rand::{SecureRandom, SystemRandom};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use sha2::{Digest, Sha256};
use std::{
    collections::HashMap,
    io::{Read, Write},
    net::{Ipv4Addr, TcpListener, TcpStream},
    time::{Duration, Instant},
};
use url::Url;

use crate::croli_quota::{
    clean_secret, complete_session, decode_jwt_payload, jwt_account, jwt_sub, CLERK_CLIENT_ID,
    CLERK_TOKEN_URL,
};

const AUTHORIZE_URL: &str = "https://clerk.croli.net/oauth/authorize";
const USERINFO_URL: &str = "https://clerk.croli.net/oauth/userinfo";
const SCOPE: &str = "openid profile email offline_access";
const TIMEOUT: Duration = Duration::from_secs(600);
const MAX_REQUEST_BYTES: usize = 32 * 1024;
const ERROR_GENERIC: &str = "Croli 浏览器授权未通过，请重新发起授权";

#[derive(Clone, Debug, Serialize, Deserialize)]
pub(crate) struct Session {
    /// 从 `/relay/api/relay/search` 换取的独立网关 Key（`csk_...`），聊天与拉模型只用它。
    pub(crate) gateway_key: String,
    /// Clerk JWT，仅用于积分查询、刷新和必要时重新换取网关 Key。
    pub(crate) access_token: Option<String>,
    /// Clerk refresh token，用于无感续期账户 JWT。
    pub(crate) refresh_token: Option<String>,
    /// 账户 JWT 过期时间（毫秒时间戳）。
    pub(crate) expires_at: Option<i64>,
    /// JWT `sub`（账号唯一标识，防止跨账号凭证串号）。
    pub(crate) user_id: String,
    /// 可选账号展示名（邮箱 / 用户名），无则由后端生成稳定脱敏标签。
    pub(crate) account: Option<String>,
    /// 已向 Croli 注册的 P-256 设备 ID（0.0.18+ 必需，兼容旧会话缺省为 None）。
    #[serde(default)]
    pub(crate) device_id: Option<String>,
    /// 已向 Croli 注册的 P-256 PKCS#8 私钥（base64url，随 Session 整体 DPAPI 加密落库）。
    #[serde(default)]
    pub(crate) device_pkcs8: Option<String>,
}

pub(crate) struct Pending {
    pub(crate) login_url: String,
    listener: TcpListener,
    redirect_uri: String,
    state: String,
    verifier: String,
    started: Instant,
    consumed: bool,
}

fn random_b64url(len: usize) -> Result<String, String> {
    let mut buf = vec![0u8; len];
    SystemRandom::new()
        .fill(&mut buf)
        .map_err(|_| "无法生成 Croli 授权随机数".to_string())?;
    Ok(URL_SAFE_NO_PAD.encode(buf))
}

fn build_authorize_url(redirect_uri: &str, state: &str, verifier: &str) -> Result<String, String> {
    let challenge = URL_SAFE_NO_PAD.encode(Sha256::digest(verifier.as_bytes()));
    let mut url = Url::parse(AUTHORIZE_URL).map_err(|_| ERROR_GENERIC.to_string())?;
    url.query_pairs_mut().extend_pairs([
        ("response_type", "code"),
        ("client_id", CLERK_CLIENT_ID),
        ("redirect_uri", redirect_uri),
        ("scope", SCOPE),
        ("code_challenge", challenge.as_str()),
        ("code_challenge_method", "S256"),
        ("state", state),
    ]);
    Ok(url.into())
}

/// 启动 Croli 独立 Clerk PKCE 浏览器授权（RFC 8252 本机回环回调 `http://127.0.0.1:<port>/callback`）。
pub(crate) fn begin() -> Result<Pending, String> {
    if crate::validation::isolated() {
        return Err("隔离验收不创建真实 Croli 浏览器授权".into());
    }
    let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0))
        .map_err(|_| "无法启动 Croli 本机授权回调端口".to_string())?;
    listener
        .set_nonblocking(true)
        .map_err(|_| ERROR_GENERIC.to_string())?;
    let port = listener
        .local_addr()
        .map_err(|_| ERROR_GENERIC.to_string())?
        .port();
    let redirect_uri = format!("http://127.0.0.1:{port}/callback");
    let state = random_b64url(32)?;
    let verifier = random_b64url(48)?;
    let login_url = build_authorize_url(&redirect_uri, &state, &verifier)?;
    Ok(Pending {
        login_url,
        listener,
        redirect_uri,
        state,
        verifier,
        started: Instant::now(),
        consumed: false,
    })
}

fn respond_html(stream: &mut TcpStream, status: &str, title: &str, detail: &str) {
    let body = format!(
        "<!doctype html><html lang=\"zh-CN\"><head><meta charset=\"utf-8\"><title>{title}</title>\
         <style>body{{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#f5f7f6;color:#111827;\
         display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;}}\
         .card{{background:#fff;border:1px solid #e5e7eb;border-radius:16px;padding:28px 32px;max-width:420px;box-shadow:0 8px 24px rgba(0,0,0,.06);}}\
         h1{{font-size:18px;margin:0 0 10px;}}p{{font-size:14px;color:#4b5563;line-height:1.6;margin:0;}}</style></head>\
         <body><div class=\"card\"><h1>{title}</h1><p>{detail}</p></div></body></html>"
    );
    let _ = write!(
        stream,
        "HTTP/1.1 {status}\r\nContent-Type: text/html; charset=utf-8\r\nCache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nConnection: close\r\nContent-Length: {}\r\n\r\n{body}",
        body.len()
    );
    let _ = stream.flush();
}

fn read_callback_target(stream: &mut TcpStream) -> Result<String, String> {
    let _ = stream.set_read_timeout(Some(Duration::from_secs(2)));
    let _ = stream.set_write_timeout(Some(Duration::from_secs(2)));
    let mut bytes = Vec::new();
    let until = Instant::now() + Duration::from_secs(3);
    while bytes.len() < MAX_REQUEST_BYTES && Instant::now() < until {
        let mut chunk = [0u8; 4096];
        match stream.read(&mut chunk) {
            Ok(0) => break,
            Ok(n) => {
                bytes.extend_from_slice(&chunk[..n]);
                if bytes.windows(4).any(|w| w == b"\r\n\r\n") {
                    break;
                }
            }
            Err(_) => break,
        }
    }
    let text = std::str::from_utf8(&bytes).map_err(|_| ERROR_GENERIC.to_string())?;
    let first = text.lines().next().ok_or_else(|| ERROR_GENERIC.to_string())?;
    let mut parts = first.split_whitespace();
    let method = parts.next().unwrap_or("");
    let target = parts.next().unwrap_or("");
    if method != "GET" || target.is_empty() {
        return Err(ERROR_GENERIC.to_string());
    }
    Ok(target.to_string())
}

fn parse_callback_query(target: &str, expected_state: &str) -> Result<Option<String>, String> {
    let (path, query) = match target.split_once('?') {
        Some(pair) => pair,
        None => (target, ""),
    };
    if path != "/callback" {
        return Ok(None);
    }
    let mut params = HashMap::new();
    for (k, v) in url::form_urlencoded::parse(query.as_bytes()) {
        params.insert(k.into_owned(), v.into_owned());
    }
    if let Some(err) = params.get("error").map(|s| s.trim()).filter(|s| !s.is_empty()) {
        let desc = params
            .get("error_description")
            .map(|s| s.trim())
            .filter(|s| !s.is_empty());
        let detail = desc.unwrap_or(err);
        return Err(format!("Croli 授权被拒绝或取消（{detail}）"));
    }
    if params.get("state").map(String::as_str) != Some(expected_state) {
        return Err("Croli 授权回调 state 校验失败，请重新发起授权".into());
    }
    let code = clean_secret(params.get("code").map(String::as_str))
        .ok_or_else(|| "Croli 授权回调缺少授权码（code）".to_string())?;
    Ok(Some(code))
}

fn fetch_userinfo_profile(
    client: &reqwest::blocking::Client,
    ua: &str,
    access_token: &str,
) -> (Option<String>, Option<String>) {
    let Ok(resp) = client
        .get(USERINFO_URL)
        .header("user-agent", ua)
        .header("accept", "application/json")
        .bearer_auth(access_token)
        .send()
    else {
        return (None, None);
    };
    if !resp.status().is_success() {
        return (None, None);
    }
    let Ok(body) = resp.json::<Value>() else {
        return (None, None);
    };
    let sub = clean_secret(body.get("sub").and_then(Value::as_str));
    let account = jwt_account(&body);
    (sub, account)
}

fn exchange_code(code: &str, redirect_uri: &str, verifier: &str) -> Result<Session, String> {
    let client = crate::net::blocking_builder()
        .timeout(Duration::from_secs(20))
        .redirect(reqwest::redirect::Policy::none())
        .build()
        .map_err(|_| "无法创建 Croli 授权客户端".to_string())?;
    let ua = crate::croli_device::client_user_agent_blocking();
    let resp = client
        .post(CLERK_TOKEN_URL)
        .header("user-agent", &ua)
        .header("accept", "application/json")
        .form(&[
            ("grant_type", "authorization_code"),
            ("client_id", CLERK_CLIENT_ID),
            ("code", code),
            ("redirect_uri", redirect_uri),
            ("code_verifier", verifier),
        ])
        .send()
        .map_err(|e| format!("Croli 换取授权令牌失败：{}", e.without_url()))?;
    let status = resp.status();
    if status.is_redirection() {
        return Err("Clerk 令牌接口返回异常重定向".into());
    }
    let body: Value = resp.json().unwrap_or(Value::Null);
    if !status.is_success() {
        let detail = body
            .get("error_description")
            .or_else(|| body.get("error"))
            .and_then(Value::as_str)
            .map(str::trim)
            .filter(|s| !s.is_empty());
        return Err(match detail {
            Some(d) => format!("Croli 授权换取令牌失败（HTTP {}：{d}）", status.as_u16()),
            None => format!("Croli 授权换取令牌失败（HTTP {}）", status.as_u16()),
        });
    }
    let access_token = clean_secret(body.get("access_token").and_then(Value::as_str))
        .ok_or_else(|| "Clerk 授权响应缺少 access_token".to_string())?;
    let refresh_token = clean_secret(body.get("refresh_token").and_then(Value::as_str));
    let expires_at = body
        .get("expires_in")
        .and_then(Value::as_i64)
        .filter(|n| *n > 0)
        .map(|s| chrono::Utc::now().timestamp_millis() + s * 1000);
    let id_claims = body
        .get("id_token")
        .and_then(Value::as_str)
        .and_then(decode_jwt_payload);
    let access_claims = decode_jwt_payload(&access_token);
    let mut user_id = jwt_sub(&access_token).or_else(|| {
        id_claims
            .as_ref()
            .and_then(|c| clean_secret(c.get("sub").and_then(Value::as_str)))
    });
    let mut account = access_claims
        .as_ref()
        .and_then(jwt_account)
        .or_else(|| id_claims.as_ref().and_then(jwt_account));
    if user_id.is_none() || account.is_none() {
        let (ui_sub, ui_acc) = fetch_userinfo_profile(&client, &ua, &access_token);
        if user_id.is_none() {
            user_id = ui_sub;
        }
        if account.is_none() {
            account = ui_acc;
        }
    }
    let imported = complete_session(
        &access_token,
        refresh_token,
        expires_at,
        user_id.as_deref(),
        account,
        "Croli 浏览器授权（已注册独立设备并换取网关 Key）",
    )?;
    Ok(imported.session)
}

/// 轮询本机回环回调；收到授权码后换取独立 Clerk 令牌、注册设备并换取 `csk_` 网关 Key。
pub(crate) fn poll(pending: &mut Pending) -> Result<Option<Session>, String> {
    if pending.consumed {
        return Err(ERROR_GENERIC.into());
    }
    if pending.started.elapsed() >= TIMEOUT {
        return Err("Croli 浏览器授权已超时，请重新发起".into());
    }
    let mut stream = match pending.listener.accept() {
        Ok((stream, _)) => stream,
        Err(err) if err.kind() == std::io::ErrorKind::WouldBlock => return Ok(None),
        Err(_) => return Err("Croli 授权回调监听异常，请重新发起".into()),
    };
    let target = match read_callback_target(&mut stream) {
        Ok(t) => t,
        Err(_) => {
            respond_html(&mut stream, "400 Bad Request", "授权回调无效", "请返回 Jolu 重新发起 Croli 浏览器授权。");
            return Ok(None);
        }
    };
    let code = match parse_callback_query(&target, &pending.state) {
        Ok(None) => {
            respond_html(&mut stream, "404 Not Found", "忽略非回调请求", "等待 Croli 授权回调。");
            return Ok(None);
        }
        Ok(Some(code)) => code,
        Err(err) => {
            pending.consumed = true;
            respond_html(&mut stream, "400 Bad Request", "Croli 授权未完成", "可关闭此页面并返回 Jolu 查看原因或重试。");
            return Err(err);
        }
    };
    pending.consumed = true;
    match exchange_code(&code, &pending.redirect_uri, &pending.verifier) {
        Ok(session) => {
            respond_html(
                &mut stream,
                "200 OK",
                "Croli 授权成功",
                "已为该账号建立独立会话与网关 Key，可关闭此标签页并返回 Jolu 保存连接。",
            );
            Ok(Some(session))
        }
        Err(err) => {
            respond_html(
                &mut stream,
                "500 Internal Server Error",
                "Croli 授权处理失败",
                "请关闭此页面并返回 Jolu 查看详细错误后重试。",
            );
            Err(err)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn authorize_url_uses_loopback_pkce_s256() {
        let url = build_authorize_url("http://127.0.0.1:45678/callback", "st_123", "ver_abc").unwrap();
        let parsed = Url::parse(&url).unwrap();
        assert_eq!(parsed.host_str(), Some("clerk.croli.net"));
        assert_eq!(parsed.path(), "/oauth/authorize");
        let map: HashMap<_, _> = parsed.query_pairs().into_owned().collect();
        assert_eq!(map.get("client_id").map(String::as_str), Some(CLERK_CLIENT_ID));
        assert_eq!(map.get("redirect_uri").map(String::as_str), Some("http://127.0.0.1:45678/callback"));
        assert_eq!(map.get("code_challenge_method").map(String::as_str), Some("S256"));
        assert_eq!(map.get("state").map(String::as_str), Some("st_123"));
        assert_eq!(map.get("scope").map(String::as_str), Some(SCOPE));
    }

    #[test]
    fn callback_parser_ignores_non_callback_and_verifies_state() {
        assert_eq!(parse_callback_query("/favicon.ico", "s1").unwrap(), None);
        assert_eq!(
            parse_callback_query("/callback?code=abc123&state=s1", "s1").unwrap().as_deref(),
            Some("abc123")
        );
        assert!(parse_callback_query("/callback?code=abc123&state=wrong", "s1").is_err());
        assert!(parse_callback_query("/callback?error=access_denied&state=s1", "s1").is_err());
    }
}
