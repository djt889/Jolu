//! 已脱敏值记忆层（`known`）与 Prompt Cache 历史前缀冻结（`sent_known`）。
//!
//! 当工具输出在新轮次中引入一个密钥后，`known` 会在后续没有上下文提示的文本里再次找回它；
//! 同时 `sent_known` 记录每段历史文本首次发给上游时的 `known` 区间，防止新学到的值回溯修改
//! 早期 system prompt 或历史消息导致 Prompt Cache 击穿。

use sha2::{Digest, Sha256};

use super::config::MaskConfig;
use super::custom::{Span, BY_KNOWN};
use super::store::MaskStore;

fn known_text_hash(sig: &str, text: &str) -> [u8; 32] {
    let mut hasher = Sha256::new();
    hasher.update(sig.as_bytes());
    hasher.update(b"\x00");
    hasher.update(text.as_bytes());
    let mut out = [0u8; 32];
    out.copy_from_slice(&hasher.finalize());
    out
}

/// 扫描 `store.known` 在 `text` 中的出现区间（用于非冻结或首次计算）。
pub(crate) fn scan_known(text: &str, store: &MaskStore, cfg: &MaskConfig, secrets_only: bool) -> Vec<(usize, usize, String)> {
    let entries = store.snapshot_known(secrets_only);
    if entries.is_empty() {
        return Vec::new();
    }
    let mut out = Vec::new();
    for (val, kind) in entries {
        if val.len() > text.len() {
            continue;
        }
        if !cfg.kind_enabled(&kind) {
            continue;
        }
        let mut from = 0;
        while let Some(rel) = text[from..].find(val.as_str()) {
            let start = from + rel;
            let end = start + val.len();
            out.push((start, end, kind.clone()));
            from = end;
        }
    }
    out
}

/// 带 Prompt Cache 冻结的 `known` 扫描：同一配置下已发过的文本沿用首次 `known` 区间。
pub(crate) fn collect_sent_known_spans(
    text: &str,
    store: &MaskStore,
    cfg: &MaskConfig,
    secrets_only: bool,
    freeze: bool,
    out: &mut Vec<Span>,
) {
    if !freeze {
        for (start, end, kind) in scan_known(text, store, cfg, secrets_only) {
            out.push(Span { start, end, kind, by: BY_KNOWN });
        }
        return;
    }
    let sig = if secrets_only {
        format!("sec_only={}", cfg.secrets as u8)
    } else {
        cfg.cache_signature()
    };
    let hash = known_text_hash(&sig, text);
    let ranges = if let Some(cached) = store.get_sent_known(&hash) {
        cached
    } else {
        let computed = scan_known(text, store, cfg, secrets_only);
        store.put_sent_known(hash, computed.clone());
        computed
    };
    for (start, end, kind) in ranges {
        if end <= text.len() && text.is_char_boundary(start) && text.is_char_boundary(end) {
            out.push(Span { start, end, kind, by: BY_KNOWN });
        }
    }
}
