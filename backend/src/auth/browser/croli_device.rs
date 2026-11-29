//! Croli 0.0.18+ 独立 P-256 设备注册与每次请求签名（`x-croli-device-*`）。
//!
//! 协议要点：
//! 1. 使用 `ring` 生成 P-256（prime256v1）密钥对，PKCS#8 私钥经 Windows DPAPI 加密落盘，绝不明文保存；
//! 2. 按 Croli 账号 `user_id` 复用同一设备键，避免重复导入消耗 3 台设备上限；
//! 3. 向 `/relay/api/device/challenge` + `/relay/api/device/register` 完成一次性设备注册；
//! 4. 每次访问 `ds.croli.net/v1/*` 时按 `METHOD\nPATH\nts\nnonce\nsha256(body)\nsha256(sk)` 计算 DER ECDSA-P256-SHA256 签名，
//!    并携带当前发布版本的 `User-Agent: croli/<version>`。

use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use ring::rand::{SecureRandom, SystemRandom};
use ring::signature::{EcdsaKeyPair, KeyPair, ECDSA_P256_SHA256_ASN1_SIGNING};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::path::{Path, PathBuf};
use std::sync::{LazyLock, Mutex};
use std::time::Duration;

const VERSION_FEED_URL: &str = "https://download.croli.net/release/latest.yml";
const FALLBACK_VERSION: &str = "0.0.19";
const VERSION_TTL_MS: i64 = 6 * 60 * 60 * 1000;
const DEVICE_CHALLENGE_URL: &str = "https://api.croli.net/relay/api/device/challenge";
const DEVICE_REGISTER_URL: &str = "https://api.croli.net/relay/api/device/register";
const SEAL_ENTROPY: &[u8] = b"jolu-croli-device-v1";

static VERSION_CACHE: LazyLock<Mutex<(i64, String)>> =
    LazyLock::new(|| Mutex::new((0, FALLBACK_VERSION.to_string())));

#[derive(Clone, Debug, Serialize, Deserialize)]
pub(crate) struct DeviceKey {
    pub(crate) device_id: String,
    pub(crate) public_key: String,
    pub(crate) pkcs8_b64: String,
    pub(crate) machine_hash: String,
    pub(crate) device_name: String,
    pub(crate) registered: bool,
}

#[derive(Clone, Debug)]
pub(crate) struct SignedHeaders {
    pub(crate) device_id: String,
    pub(crate) timestamp: String,
    pub(crate) nonce: String,
    pub(crate) signature: String,
}

pub(crate) fn sha256_hex(bytes: &[u8]) -> String {
    Sha256::digest(bytes)
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect()
}

fn machine_hostname() -> String {
    for key in ["COMPUTERNAME", "HOSTNAME"] {
        if let Ok(val) = std::env::var(key) {
            let trimmed = val.trim();
            if !trimmed.is_empty() {
                return trimmed.chars().take(64).collect();
            }
        }
    }
    "Jolu".to_string()
}

pub(crate) fn parse_version_manifest(text: &str) -> Option<String> {
    for line in text.lines() {
        let trimmed = line.trim();
        let Some(rest) = trimmed.strip_prefix("version:") else {
            continue;
        };
        let ver = rest.trim().trim_matches(['\'', '"']).trim();
        let valid = !ver.is_empty()
            && ver.len() <= 32
            && ver.as_bytes()[0].is_ascii_digit()
            && ver
                .bytes()
                .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'.' | b'-' | b'+'));
        if valid {
            return Some(ver.to_string());
        }
    }
    None
}

fn cached_version_if_fresh() -> Option<String> {
    let now = chrono::Utc::now().timestamp_millis();
    let guard = VERSION_CACHE.lock().ok()?;
    if guard.0 > 0 && now - guard.0 < VERSION_TTL_MS {
        Some(guard.1.clone())
    } else {
        None
    }
}

fn store_version(ver: String) -> String {
    let now = chrono::Utc::now().timestamp_millis();
    if let Ok(mut guard) = VERSION_CACHE.lock() {
        *guard = (now, ver.clone());
    }
    ver
}

/// 返回当前发布版本的 `croli/<version>` User-Agent（同步版，6 小时缓存，离线回退 `0.0.19`）。
pub(crate) fn client_user_agent_blocking() -> String {
    if let Some(ver) = cached_version_if_fresh() {
        return format!("croli/{ver}");
    }
    let fetched = crate::net::blocking_builder()
        .timeout(Duration::from_secs(5))
        .redirect(reqwest::redirect::Policy::none())
        .build()
        .ok()
        .and_then(|c| {
            c.get(VERSION_FEED_URL)
                .header("user-agent", format!("croli/{FALLBACK_VERSION}"))
                .send()
                .ok()
        })
        .filter(|r| r.status().is_success())
        .and_then(|r| r.text().ok())
        .and_then(|t| parse_version_manifest(&t));
    let ver = store_version(fetched.unwrap_or_else(|| FALLBACK_VERSION.to_string()));
    format!("croli/{ver}")
}

/// 返回当前发布版本的 `croli/<version>` User-Agent（异步版，6 小时缓存）。
pub(crate) async fn client_user_agent_async(client: &reqwest::Client) -> String {
    if let Some(ver) = cached_version_if_fresh() {
        return format!("croli/{ver}");
    }
    let fetched = match client
        .get(VERSION_FEED_URL)
        .header("user-agent", format!("croli/{FALLBACK_VERSION}"))
        .timeout(Duration::from_secs(5))
        .send()
        .await
    {
        Ok(resp) if resp.status().is_success() => resp
            .text()
            .await
            .ok()
            .and_then(|t| parse_version_manifest(&t)),
        _ => None,
    };
    let ver = store_version(fetched.unwrap_or_else(|| FALLBACK_VERSION.to_string()));
    format!("croli/{ver}")
}

fn generate_device_key() -> Result<DeviceKey, String> {
    let rng = SystemRandom::new();
    let pkcs8 = EcdsaKeyPair::generate_pkcs8(&ECDSA_P256_SHA256_ASN1_SIGNING, &rng)
        .map_err(|_| "无法生成 Croli P-256 设备密钥".to_string())?;
    let pair = EcdsaKeyPair::from_pkcs8(&ECDSA_P256_SHA256_ASN1_SIGNING, pkcs8.as_ref(), &rng)
        .map_err(|_| "无法校验新建的 Croli 设备密钥".to_string())?;
    let raw_pub = pair.public_key().as_ref();
    let device_id = sha256_hex(raw_pub);
    let public_key = URL_SAFE_NO_PAD.encode(raw_pub);
    let device_name = machine_hostname();
    let machine_hash = sha256_hex(format!("jolu|{device_name}|{public_key}").as_bytes());
    Ok(DeviceKey {
        device_id,
        public_key,
        pkcs8_b64: URL_SAFE_NO_PAD.encode(pkcs8.as_ref()),
        machine_hash,
        device_name,
        registered: false,
    })
}

fn sign_canonical(pkcs8_b64: &str, canonical: &str) -> Result<String, String> {
    let pkcs8 = URL_SAFE_NO_PAD
        .decode(pkcs8_b64.trim())
        .map_err(|_| "Croli 设备密钥解码失败".to_string())?;
    let rng = SystemRandom::new();
    let pair = EcdsaKeyPair::from_pkcs8(&ECDSA_P256_SHA256_ASN1_SIGNING, &pkcs8, &rng)
        .map_err(|_| "Croli 设备密钥无效".to_string())?;
    let sig = pair
        .sign(&rng, canonical.as_bytes())
        .map_err(|_| "Croli 设备签名失败".to_string())?;
    Ok(URL_SAFE_NO_PAD.encode(sig.as_ref()))
}

fn device_dir() -> Option<PathBuf> {
    crate::infra::paths::config_directory()
        .ok()
        .map(|d| d.join("croli-devices"))
}

fn device_file_for(user_id: &str) -> Option<PathBuf> {
    let dir = device_dir()?;
    let tag = &sha256_hex(user_id.trim().as_bytes())[..12];
    Some(dir.join(format!("dev-{tag}.bin")))
}

fn read_sealed_device(path: &Path) -> Option<DeviceKey> {
    let protected = std::fs::read(path).ok()?;
    let plain = crate::auth_snapshot::protect(&protected, SEAL_ENTROPY, false).ok()?;
    let device: DeviceKey = serde_json::from_slice(&plain).ok()?;
    // 校验密钥确实能被 ring 解析
    let pkcs8 = URL_SAFE_NO_PAD.decode(device.pkcs8_b64.trim()).ok()?;
    let rng = SystemRandom::new();
    EcdsaKeyPair::from_pkcs8(&ECDSA_P256_SHA256_ASN1_SIGNING, &pkcs8, &rng).ok()?;
    Some(device)
}

fn save_sealed_device(path: &Path, device: &DeviceKey) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(|e| format!("无法创建 Croli 设备目录：{e}"))?;
    }
    let plain = serde_json::to_vec(device).map_err(|_| "无法序列化 Croli 设备状态".to_string())?;
    let sealed = crate::auth_snapshot::protect(&plain, SEAL_ENTROPY, true)?;
    let tmp = path.with_extension(format!("tmp-{}", std::process::id()));
    std::fs::write(&tmp, sealed).map_err(|e| format!("无法写入 Croli 设备密钥：{e}"))?;
    std::fs::rename(&tmp, path).map_err(|e| {
        let _ = std::fs::remove_file(&tmp);
        format!("无法保存 Croli 设备密钥：{e}")
    })
}

pub(crate) fn load_or_create_for_user(user_id: &str) -> Result<(DeviceKey, Option<PathBuf>), String> {
    let path = device_file_for(user_id);
    if let Some(p) = path.as_deref() {
        if let Some(existing) = read_sealed_device(p) {
            return Ok((existing, Some(p.to_path_buf())));
        }
    }
    let created = generate_device_key()?;
    if let Some(p) = path.as_deref() {
        let _ = save_sealed_device(p, &created);
    }
    Ok((created, path))
}

/// 查找本机任一已注册的 Croli 设备密钥（供纯 API Key 场景复用签名）。
pub(crate) fn load_any_registered() -> Option<DeviceKey> {
    let dir = device_dir()?;
    let entries = std::fs::read_dir(dir).ok()?;
    for entry in entries.flatten() {
        let path = entry.path();
        if path.extension().and_then(|e| e.to_str()) != Some("bin") {
            continue;
        }
        if let Some(dev) = read_sealed_device(&path) {
            if dev.registered {
                return Some(dev);
            }
        }
    }
    None
}

fn register_payload(device: &DeviceKey, challenge: &str) -> Result<Value, String> {
    let canonical = format!("croli-device-register\n{challenge}\n{}", device.machine_hash);
    let signature = sign_canonical(&device.pkcs8_b64, &canonical)?;
    Ok(json!({
        "deviceId": device.device_id,
        "publicKey": device.public_key,
        "challenge": challenge,
        "signature": signature,
        "keyStorage": "keychain",
        "machineHash": device.machine_hash,
        "deviceName": device.device_name,
        "deviceModel": "System Product Name",
    }))
}

fn parse_register_response(status: u16, payload: &Value, device: &mut DeviceKey) -> Result<(), String> {
    if (200..300).contains(&status) && payload.get("success").and_then(Value::as_bool) == Some(true)
    {
        if let Some(id) = payload
            .get("deviceId")
            .and_then(Value::as_str)
            .map(str::trim)
            .filter(|s| !s.is_empty())
        {
            device.device_id = id.to_string();
        }
        device.registered = true;
        return Ok(());
    }
    let code = payload
        .get("error")
        .and_then(Value::as_str)
        .or_else(|| payload.get("message").and_then(Value::as_str))
        .unwrap_or("");
    if code == "account_device_limit" {
        return Err(
            "该 Croli 账号已达到 3 台设备上限，请先在 Croli 设置中移除旧设备后重试".into(),
        );
    }
    if status == 401 {
        return Err("Croli 登录会话已过期，请在 Croli 客户端重新登录后重试".into());
    }
    let detail = if code.is_empty() {
        format!("HTTP {status}")
    } else {
        code.chars().take(160).collect()
    };
    Err(format!("Croli 设备注册失败（{detail}）"))
}

/// 确保该 Croli 账号在本机已有已注册的 P-256 设备密钥（同步版，导入时调用）。
pub(crate) fn ensure_registered_blocking(
    client: &reqwest::blocking::Client,
    user_id: &str,
    jwt: &str,
    force: bool,
) -> Result<DeviceKey, String> {
    let (mut device, path) = load_or_create_for_user(user_id)?;
    if device.registered && !force {
        return Ok(device);
    }
    let ua = client_user_agent_blocking();
    let ch_resp = client
        .post(DEVICE_CHALLENGE_URL)
        .header("user-agent", &ua)
        .header("accept", "application/json")
        .bearer_auth(jwt)
        .json(&json!({}))
        .send()
        .map_err(|e| format!("Croli 设备挑战请求失败：{}", e.without_url()))?;
    let ch_status = ch_resp.status().as_u16();
    let ch_body: Value = ch_resp.json().unwrap_or(Value::Null);
    if !(200..300).contains(&ch_status) {
        let hint = if ch_status == 401 {
            "，请在 Croli 客户端重新登录"
        } else {
            ""
        };
        return Err(format!("Croli 设备挑战失败（HTTP {ch_status}）{hint}"));
    }
    let challenge = ch_body
        .get("challenge")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "Croli 设备挑战响应缺少 challenge".to_string())?;

    let body = register_payload(&device, challenge)?;
    let reg_resp = client
        .post(DEVICE_REGISTER_URL)
        .header("user-agent", &ua)
        .header("accept", "application/json")
        .bearer_auth(jwt)
        .json(&body)
        .send()
        .map_err(|e| format!("Croli 设备注册请求失败：{}", e.without_url()))?;
    let reg_status = reg_resp.status().as_u16();
    let reg_body: Value = reg_resp.json().unwrap_or(Value::Null);
    parse_register_response(reg_status, &reg_body, &mut device)?;
    if let Some(p) = path.as_deref() {
        let _ = save_sealed_device(p, &device);
    }
    Ok(device)
}

/// 确保该 Croli 账号在本机已有已注册的 P-256 设备密钥（异步版，网关刷新时调用）。
pub(crate) async fn ensure_registered_async(
    client: &reqwest::Client,
    user_id: &str,
    jwt: &str,
    force: bool,
) -> Result<DeviceKey, String> {
    let (mut device, path) = load_or_create_for_user(user_id)?;
    if device.registered && !force {
        return Ok(device);
    }
    let ua = client_user_agent_async(client).await;
    let ch_resp = client
        .post(DEVICE_CHALLENGE_URL)
        .header("user-agent", &ua)
        .header("accept", "application/json")
        .bearer_auth(jwt)
        .json(&json!({}))
        .send()
        .await
        .map_err(|_| "Croli 设备挑战请求失败".to_string())?;
    let ch_status = ch_resp.status().as_u16();
    let ch_body: Value = ch_resp.json().await.unwrap_or(Value::Null);
    if !(200..300).contains(&ch_status) {
        return Err(format!("Croli 设备挑战失败（HTTP {ch_status}）"));
    }
    let challenge = ch_body
        .get("challenge")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "Croli 设备挑战响应缺少 challenge".to_string())?;

    let body = register_payload(&device, challenge)?;
    let reg_resp = client
        .post(DEVICE_REGISTER_URL)
        .header("user-agent", &ua)
        .header("accept", "application/json")
        .bearer_auth(jwt)
        .json(&body)
        .send()
        .await
        .map_err(|_| "Croli 设备注册请求失败".to_string())?;
    let reg_status = reg_resp.status().as_u16();
    let reg_body: Value = reg_resp.json().await.unwrap_or(Value::Null);
    parse_register_response(reg_status, &reg_body, &mut device)?;
    if let Some(p) = path.as_deref() {
        let _ = save_sealed_device(p, &device);
    }
    Ok(device)
}

/// 按 Croli 0.0.18+ 规范对单次上游请求签名：
/// `METHOD\nPATH\nunix_ts\nnonce32hex\nsha256(body)\nsha256(sk)`。
pub(crate) fn sign_request(
    device_id: &str,
    pkcs8_b64: &str,
    sk: &str,
    method: &str,
    url: &str,
    body: &[u8],
) -> Result<SignedHeaders, String> {
    let parsed = reqwest::Url::parse(url).map_err(|_| "Croli 请求地址无效".to_string())?;
    let path = parsed.path();
    let ts = chrono::Utc::now().timestamp().to_string();
    let mut nonce_bytes = [0u8; 16];
    SystemRandom::new()
        .fill(&mut nonce_bytes)
        .map_err(|_| "无法生成 Croli 签名随机数".to_string())?;
    let nonce: String = nonce_bytes.iter().map(|b| format!("{b:02x}")).collect();
    sign_request_fixed(device_id, pkcs8_b64, sk, method, path, &ts, &nonce, body)
}

fn sign_request_fixed(
    device_id: &str,
    pkcs8_b64: &str,
    sk: &str,
    method: &str,
    path: &str,
    ts: &str,
    nonce: &str,
    body: &[u8],
) -> Result<SignedHeaders, String> {
    let canonical = format!(
        "{}\n{}\n{}\n{}\n{}\n{}",
        method.to_ascii_uppercase(),
        path,
        ts,
        nonce,
        sha256_hex(body),
        sha256_hex(sk.as_bytes()),
    );
    let signature = sign_canonical(pkcs8_b64, &canonical)?;
    Ok(SignedHeaders {
        device_id: device_id.to_string(),
        timestamp: ts.to_string(),
        nonce: nonce.to_string(),
        signature,
    })
}

pub(crate) fn apply_to_header_map(
    headers: &mut axum::http::HeaderMap,
    signed: &SignedHeaders,
    ua: &str,
) {
    if let Ok(v) = axum::http::HeaderValue::from_str(ua) {
        headers.insert("user-agent", v);
    }
    if let Ok(v) = axum::http::HeaderValue::from_str(&signed.device_id) {
        headers.insert("x-croli-device-id", v);
    }
    if let Ok(v) = axum::http::HeaderValue::from_str(&signed.timestamp) {
        headers.insert("x-croli-timestamp", v);
    }
    if let Ok(v) = axum::http::HeaderValue::from_str(&signed.nonce) {
        headers.insert("x-croli-nonce", v);
    }
    if let Ok(v) = axum::http::HeaderValue::from_str(&signed.signature) {
        headers.insert("x-croli-signature", v);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use ring::signature::{UnparsedPublicKey, ECDSA_P256_SHA256_ASN1};

    #[test]
    fn generated_p256_key_and_request_signature_verify_cryptographically() {
        let dev = generate_device_key().unwrap();
        let raw_pub = URL_SAFE_NO_PAD.decode(&dev.public_key).unwrap();
        assert_eq!(raw_pub.len(), 65, "未压缩 P-256 公钥必须是 65 字节");
        assert_eq!(raw_pub[0], 0x04, "未压缩 SEC1 点必须以 0x04 开头");
        assert_eq!(dev.device_id, sha256_hex(&raw_pub));

        // 1. 验证注册签名
        let reg = register_payload(&dev, "ch-abc-123").unwrap();
        let reg_sig = URL_SAFE_NO_PAD
            .decode(reg["signature"].as_str().unwrap())
            .unwrap();
        let reg_msg = format!("croli-device-register\nch-abc-123\n{}", dev.machine_hash);
        UnparsedPublicKey::new(&ECDSA_P256_SHA256_ASN1, &raw_pub)
            .verify(reg_msg.as_bytes(), &reg_sig)
            .expect("设备注册 DER ECDSA 签名应通过公钥验签");

        // 2. 验证请求签名
        let body = br#"{"model":"DeepSeek-V4.1-Flash","messages":[{"role":"user","content":"hi"}]}"#;
        let sk = "csk_test_1234567890abcdef";
        let signed = sign_request_fixed(
            &dev.device_id,
            &dev.pkcs8_b64,
            sk,
            "POST",
            "/v1/chat/completions",
            "1735000000",
            "00112233445566778899aabbccddeeff",
            body,
        )
        .unwrap();
        let req_sig = URL_SAFE_NO_PAD.decode(&signed.signature).unwrap();
        let req_msg = format!(
            "POST\n/v1/chat/completions\n1735000000\n00112233445566778899aabbccddeeff\n{}\n{}",
            sha256_hex(body),
            sha256_hex(sk.as_bytes()),
        );
        UnparsedPublicKey::new(&ECDSA_P256_SHA256_ASN1, &raw_pub)
            .verify(req_msg.as_bytes(), &req_sig)
            .expect("模型请求 DER ECDSA 签名应通过公钥验签");
    }

    #[test]
    fn parse_version_manifest_reads_semver_and_rejects_junk() {
        assert_eq!(
            parse_version_manifest("version: 0.0.19\nfiles:\n  - url: x.exe\n").as_deref(),
            Some("0.0.19")
        );
        assert_eq!(
            parse_version_manifest("version: '0.0.20-beta.1'").as_deref(),
            Some("0.0.20-beta.1")
        );
        assert_eq!(parse_version_manifest("not-version: 1.0.0"), None);
        assert_eq!(parse_version_manifest("version: ../bad"), None);
    }

    #[test]
    fn register_response_maps_device_limit_clearly() {
        let mut dev = generate_device_key().unwrap();
        let err = parse_register_response(
            403,
            &json!({"success": false, "error": "account_device_limit"}),
            &mut dev,
        )
        .unwrap_err();
        assert!(err.contains("3 台设备上限"));
        assert!(!dev.registered);

        parse_register_response(
            200,
            &json!({"success": true, "deviceId": "server-assigned-id"}),
            &mut dev,
        )
        .unwrap();
        assert!(dev.registered);
        assert_eq!(dev.device_id, "server-assigned-id");
    }
}
