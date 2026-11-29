//! HMAC-SHA256 持久化密钥与进程内占位符/保形/已知值映射表。
//!
//! - 32 字节密钥持久化在 `<data_dir>/redact.key`，跨重启同一原值占位符稳定；
//! - 原值映射表只在进程内存，绝不落盘；上限 `MAX_VALUES`（200,000），超限淘汰一半并重建索引；
//! - `sent_known` 双代冻结表保护 Prompt Cache 前缀，防止新学到的秘密回溯改写历史消息。

use std::collections::{HashMap, HashSet};
use std::path::Path;
use std::sync::{LazyLock, Mutex, RwLock};

use sha2::{Digest, Sha256};

use super::shape::{is_shape_eligible_kind, shaped_for};

pub(crate) const MAX_VALUES: usize = 200_000;
pub(crate) const SENT_GEN_LIMIT: usize = 65_536;
pub(crate) const MIN_KNOWN_LEN: usize = 8;

const BASE32_LOWER: &[u8; 32] = b"abcdefghijklmnopqrstuvwxyz234567";

static SECRET_KEY: LazyLock<RwLock<[u8; 32]>> = LazyLock::new(|| RwLock::new(random_key()));

fn random_key() -> [u8; 32] {
    let mut key = [0u8; 32];
    #[cfg(windows)]
    {
        use windows_sys::Win32::Security::Cryptography::{
            BCryptGenRandom, BCRYPT_USE_SYSTEM_PREFERRED_RNG,
        };
        let status = unsafe {
            BCryptGenRandom(
                std::ptr::null_mut(),
                key.as_mut_ptr(),
                key.len() as u32,
                BCRYPT_USE_SYSTEM_PREFERRED_RNG,
            )
        };
        if status >= 0 {
            return key;
        }
    }
    #[cfg(unix)]
    {
        use std::io::Read as _;
        if let Ok(mut f) = std::fs::File::open("/dev/urandom") {
            if f.read_exact(&mut key).is_ok() {
                return key;
            }
        }
    }
    let nanos = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let digest = Sha256::digest(format!("jolu-redact-{nanos}-{}", std::process::id()).as_bytes());
    key.copy_from_slice(&digest);
    key
}

/// 启动时加载或创建 `<data_dir>/redact.key`（32 字节原始密钥）。
pub(crate) fn init_key(data_dir: &Path) {
    let path = data_dir.join("redact.key");
    if let Ok(bytes) = std::fs::read(&path) {
        if bytes.len() == 32 {
            let mut key = [0u8; 32];
            key.copy_from_slice(&bytes);
            if let Ok(mut guard) = SECRET_KEY.write() {
                *guard = key;
            }
            return;
        }
    }
    let key = random_key();
    if let Some(parent) = path.parent() {
        let _ = std::fs::create_dir_all(parent);
    }
    let _ = std::fs::write(&path, key);
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = std::fs::set_permissions(&path, std::fs::Permissions::from_mode(0o600));
    }
    if let Ok(mut guard) = SECRET_KEY.write() {
        *guard = key;
    }
}

pub(crate) fn current_key() -> [u8; 32] {
    SECRET_KEY.read().map(|g| *g).unwrap_or_else(|_| random_key())
}

/// RFC 2104 HMAC-SHA256（无额外依赖）。
pub(crate) fn hmac_sha256(key: &[u8; 32], parts: &[&[u8]]) -> [u8; 32] {
    let mut ipad = [0x36u8; 64];
    let mut opad = [0x5cu8; 64];
    for i in 0..32 {
        ipad[i] ^= key[i];
        opad[i] ^= key[i];
    }
    let mut inner = Sha256::new();
    inner.update(ipad);
    for p in parts {
        inner.update(p);
    }
    let inner_hash = inner.finalize();

    let mut outer = Sha256::new();
    outer.update(opad);
    outer.update(inner_hash);
    let mut out = [0u8; 32];
    out.copy_from_slice(&outer.finalize());
    out
}

/// 取 5 字节（40 bits）编码为 8 位小写 RFC 4648 Base32（与 magpie `tag()` 同格式）。
pub(crate) fn base32_lower_8(bytes: &[u8]) -> String {
    let v: u64 = ((bytes[0] as u64) << 32)
        | ((bytes[1] as u64) << 24)
        | ((bytes[2] as u64) << 16)
        | ((bytes[3] as u64) << 8)
        | (bytes[4] as u64);
    let mut out = String::with_capacity(8);
    for shift in (0..8).rev() {
        let idx = ((v >> (shift * 5)) & 0x1f) as usize;
        out.push(BASE32_LOWER[idx] as char);
    }
    out
}

/// 计算标准占位符 `{{<KIND>_<8位小写base32>}}`（不写内存表）。
pub(crate) fn tag_with_key(key: &[u8; 32], kind: &str, value: &str) -> String {
    let mac = hmac_sha256(key, &[kind.as_bytes(), b"\x00", value.as_bytes()]);
    let hash = base32_lower_8(&mac[..5]);
    format!("{{{{{kind}_{hash}}}}}")
}

#[derive(Clone, Debug)]
pub(crate) struct KnownEntry {
    pub kind: String,
    pub placeholder: String,
}

#[derive(Default)]
pub(crate) struct StoreInner {
    /// 占位符或保形假值 -> 原值
    pub values: HashMap<String, String>,
    /// 已生成的保形假值 -> 原值（用于高效扫描还原与防二次脱敏）
    pub shapes: HashMap<String, String>,
    /// 本进程生成过的占位符种类集合（供 SSE `word_tail` 识别无花括号截断）
    pub kinds: HashSet<String>,
    /// 原值（长度 >= MIN_KNOWN_LEN 且非 TERM）-> (kind, 占位符)
    pub known: HashMap<String, KnownEntry>,
}

/// Prompt Cache 冻结表：记录某段文本首次发送时命中的 `known` 区间（仅存区间与种类，不存原值）。
#[derive(Default)]
struct SentKnown {
    cur: HashMap<[u8; 32], Vec<(usize, usize, String)>>,
    old: HashMap<[u8; 32], Vec<(usize, usize, String)>>,
}

impl SentKnown {
    fn get(&mut self, hash: &[u8; 32]) -> Option<Vec<(usize, usize, String)>> {
        if let Some(spans) = self.cur.get(hash) {
            return Some(spans.clone());
        }
        if let Some(spans) = self.old.remove(hash) {
            self.insert(*hash, spans.clone());
            return Some(spans);
        }
        None
    }

    fn insert(&mut self, hash: [u8; 32], spans: Vec<(usize, usize, String)>) {
        if self.cur.len() >= SENT_GEN_LIMIT {
            self.old = std::mem::take(&mut self.cur);
        }
        self.cur.insert(hash, spans);
    }
}

pub(crate) struct MaskStore {
    key: Option<[u8; 32]>,
    pub(crate) inner: Mutex<StoreInner>,
    sent_known: Mutex<SentKnown>,
}

impl MaskStore {
    pub(crate) fn new() -> Self {
        Self {
            key: None,
            inner: Mutex::new(StoreInner::default()),
            sent_known: Mutex::new(SentKnown::default()),
        }
    }

    #[cfg(test)]
    pub(crate) fn with_key(key: [u8; 32]) -> Self {
        Self {
            key: Some(key),
            inner: Mutex::new(StoreInner::default()),
            sent_known: Mutex::new(SentKnown::default()),
        }
    }

    pub(crate) fn key(&self) -> [u8; 32] {
        self.key.unwrap_or_else(current_key)
    }

    pub(crate) fn available(&self) -> bool {
        !self.inner.is_poisoned()
    }

    pub(crate) fn hit_count(&self) -> usize {
        self.inner
            .lock()
            .map(|g| g.values.len())
            .unwrap_or_else(|p| p.into_inner().values.len())
    }

    /// 预览专用：只生成占位符/保形假值，绝不写内存表。
    pub(crate) fn preview_token(&self, kind: &str, value: &str, shape: bool) -> String {
        let key = self.key();
        if shape && is_shape_eligible_kind(kind) {
            if let Some(fake) = shaped_for(&key, kind, value) {
                return fake;
            }
        }
        tag_with_key(&key, kind, value)
    }

    /// 登记并返回占位符或保形假值；表锁被毒化返回 `Err(())`（调用方必须 503 拒发）。
    pub(crate) fn register(&self, kind: &str, value: &str, shape: bool) -> Result<String, ()> {
        let key = self.key();
        let mut inner = self.inner.lock().map_err(|_| ())?;
        if inner.values.len() >= MAX_VALUES {
            evict_half(&mut inner);
        }
        let token = if shape && is_shape_eligible_kind(kind) {
            match shaped_for(&key, kind, value) {
                Some(fake) => match inner.values.get(&fake) {
                    Some(existing) if existing != value => tag_with_key(&key, kind, value),
                    _ => {
                        inner.shapes.entry(fake.clone()).or_insert_with(|| value.to_string());
                        fake
                    }
                },
                None => tag_with_key(&key, kind, value),
            }
        } else {
            tag_with_key(&key, kind, value)
        };

        inner.values.entry(token.clone()).or_insert_with(|| value.to_string());
        inner.kinds.insert(kind.to_string());
        if kind != "TERM" && value.len() >= MIN_KNOWN_LEN {
            insert_known(&mut inner.known, value, kind, &token);
        }
        Ok(token)
    }

    pub(crate) fn lookup(&self, token: &str) -> Option<String> {
        let guard = match self.inner.lock() {
            Ok(g) => g,
            Err(p) => p.into_inner(),
        };
        guard.values.get(token).cloned()
    }

    pub(crate) fn has_shapes(&self) -> bool {
        let guard = match self.inner.lock() {
            Ok(g) => g,
            Err(p) => p.into_inner(),
        };
        !guard.shapes.is_empty()
    }

    pub(crate) fn snapshot_shapes(&self) -> Vec<(String, String)> {
        let guard = match self.inner.lock() {
            Ok(g) => g,
            Err(p) => p.into_inner(),
        };
        let mut list: Vec<(String, String)> = guard
            .shapes
            .iter()
            .map(|(k, v)| (k.clone(), v.clone()))
            .collect();
        // 长假值优先，避免短前缀抢先替换
        list.sort_by(|a, b| b.0.len().cmp(&a.0.len()).then_with(|| a.0.cmp(&b.0)));
        list
    }

    pub(crate) fn snapshot_kinds(&self) -> Vec<String> {
        let guard = match self.inner.lock() {
            Ok(g) => g,
            Err(p) => p.into_inner(),
        };
        guard.kinds.iter().cloned().collect()
    }

    pub(crate) fn snapshot_known(&self, secrets_only: bool) -> Vec<(String, String)> {
        let guard = match self.inner.lock() {
            Ok(g) => g,
            Err(p) => p.into_inner(),
        };
        guard
            .known
            .iter()
            .filter(|(_, entry)| !secrets_only || !super::config::is_personal_kind(&entry.kind))
            .map(|(val, entry)| (val.clone(), entry.kind.clone()))
            .collect()
    }

    pub(crate) fn get_sent_known(&self, hash: &[u8; 32]) -> Option<Vec<(usize, usize, String)>> {
        self.sent_known.lock().ok()?.get(hash)
    }

    pub(crate) fn put_sent_known(&self, hash: [u8; 32], spans: Vec<(usize, usize, String)>) {
        if let Ok(mut guard) = self.sent_known.lock() {
            guard.insert(hash, spans);
        }
    }
}

fn insert_known(known: &mut HashMap<String, KnownEntry>, value: &str, kind: &str, token: &str) {
    match known.get(value) {
        Some(existing) if existing.placeholder.as_str() <= token => {}
        _ => {
            known.insert(
                value.to_string(),
                KnownEntry { kind: kind.to_string(), placeholder: token.to_string() },
            );
        }
    }
}

/// 淘汰一半条目并重建 `known` 索引（与 magpie `makeRoom` + `reindexKnown` 一致）。
fn evict_half(inner: &mut StoreInner) {
    let drop_count = MAX_VALUES / 2;
    let to_drop: Vec<String> = inner.values.keys().take(drop_count).cloned().collect();
    for key in to_drop {
        inner.values.remove(&key);
        inner.shapes.remove(&key);
    }
    inner.known.clear();
    let pairs: Vec<(String, String)> = inner
        .values
        .iter()
        .map(|(k, v)| (k.clone(), v.clone()))
        .collect();
    for (token, original) in pairs {
        if original.len() < MIN_KNOWN_LEN {
            continue;
        }
        let Some(kind) = kind_from_token(&token) else { continue };
        if kind != "TERM" {
            insert_known(&mut inner.known, &original, kind, &token);
        }
    }
}

fn kind_from_token(token: &str) -> Option<&str> {
    let body = token.strip_prefix("{{")?.strip_suffix("}}")?;
    let (kind, _) = body.rsplit_once('_')?;
    (!kind.is_empty()).then_some(kind)
}
