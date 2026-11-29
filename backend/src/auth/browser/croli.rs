//! Croli 本机登录态导入后加密保存的会话快照（`gateway_key` + 可选 Clerk 续期凭据）。
//!
//! 凭据仅在 Rust 后端保存与解封，绝不返回给前端或写入日志。

use serde::{Deserialize, Serialize};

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
