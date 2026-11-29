//! 保形假密钥模式（与 magpie `internal/redact/shape.go` 一致）：
//! 仅对密钥类生效，保留前缀、分隔符、长度与字符类别，响应侧完整还原。

use super::config::is_personal_kind;
use super::store::{hmac_sha256, MaskStore};

const MIN_SHAPE_LEN: usize = 8;
const MIN_RANDOM_CHARS: usize = 6;

const KNOWN_HEADS: [&str; 22] = [
    "sk-ant-api03-",
    "sk-ant-oat01-",
    "sk-proj-",
    "sk-svcacct-",
    "sk-or-v1-",
    "sk-live-",
    "sk_live_",
    "rk_live_",
    "github_pat_",
    "dop_v1_",
    "whsec_",
    "glpat-",
    "shpat_",
    "xapp-",
    "pypi-",
    "pplx-",
    "ya29.",
    "AIza",
    "AKIA",
    "ASIA",
    "xai-",
    "SG.",
];

/// 个人数据与自定义脱敏词不做保形，始终用标准 `{{...}}` 占位符。
pub(crate) fn is_shape_eligible_kind(kind: &str) -> bool {
    kind != "TERM" && kind != "PRIVATE_KEY" && !is_personal_kind(kind)
}

fn shape_char(b: u8) -> bool {
    b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_' | b'.')
}

fn is_sep(b: u8) -> bool {
    matches!(b, b'-' | b'_' | b'.')
}

/// 保留前缀长度（不改变服务商前缀，避免下游格式校验报错）。
fn key_head_len(value: &str) -> usize {
    for head in KNOWN_HEADS {
        if value.starts_with(head) {
            return head.len();
        }
    }
    let bytes = value.as_bytes();
    // 通用短前缀如 `sk-` / `ghp_` / `oc_sk_`
    if let Some(pos) = bytes.iter().position(|&b| b == b'-' || b == b'_') {
        if (1..=4).contains(&pos) && bytes[..pos].iter().all(|b| b.is_ascii_alphabetic()) {
            let after = pos + 1;
            if bytes.get(after..after + 3) == Some(b"sk_") || bytes.get(after..after + 3) == Some(b"sk-") {
                return after + 3;
            }
            return after;
        }
    }
    0
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum HexMode {
    None,
    Lower,
    Upper,
}

fn detect_hex_mode(tail: &[u8]) -> HexMode {
    let mut has_lower = false;
    let mut has_upper = false;
    let mut has_digit = false;
    for &b in tail {
        if is_sep(b) {
            continue;
        }
        match b {
            b'0'..=b'9' => has_digit = true,
            b'a'..=b'f' => has_lower = true,
            b'A'..=b'F' => has_upper = true,
            _ => return HexMode::None,
        }
    }
    if !has_digit {
        return HexMode::None;
    }
    if has_lower && !has_upper {
        HexMode::Lower
    } else if has_upper && !has_lower {
        HexMode::Upper
    } else {
        HexMode::None
    }
}

/// 为密钥确定性生成保形假值；不满足条件返回 `None`（退回标准占位符）。
pub(crate) fn shaped_for(key: &[u8; 32], kind: &str, value: &str) -> Option<String> {
    if value.len() < MIN_SHAPE_LEN || !value.bytes().all(shape_char) {
        return None;
    }
    let head_len = key_head_len(value);
    let tail = &value.as_bytes()[head_len..];
    let random_count = tail.iter().filter(|&&b| !is_sep(b)).count();
    if random_count < MIN_RANDOM_CHARS {
        return None;
    }
    let hex_mode = detect_hex_mode(tail);
    let seed = hmac_sha256(key, &[b"shape\x00", kind.as_bytes(), b"\x00", value.as_bytes()]);

    let mut out = Vec::with_capacity(value.len());
    out.extend_from_slice(&value.as_bytes()[..head_len]);

    let mut counter: u32 = 0;
    let mut stream = [0u8; 32];
    let mut pos = 32usize;
    let mut next_byte = || -> u8 {
        if pos >= 32 {
            stream = hmac_sha256(&seed, &[&counter.to_be_bytes()]);
            counter = counter.wrapping_add(1);
            pos = 0;
        }
        let b = stream[pos];
        pos += 1;
        b
    };

    for &b in tail {
        if is_sep(b) {
            out.push(b);
            continue;
        }
        let r = next_byte();
        let mapped = match hex_mode {
            HexMode::Lower => b"0123456789abcdef"[(r & 0x0f) as usize],
            HexMode::Upper => b"0123456789ABCDEF"[(r & 0x0f) as usize],
            HexMode::None => match b {
                b'0'..=b'9' => b'0' + (r % 10),
                b'a'..=b'z' => b'a' + (r % 26),
                b'A'..=b'Z' => b'A' + (r % 26),
                _ => b,
            },
        };
        out.push(mapped);
    }

    let fake = String::from_utf8(out).ok()?;
    (fake != value).then_some(fake)
}

/// 找出文本里已经出现的保形假密钥区间，防止二次脱敏把假密钥再次套壳。
pub(crate) fn existing_shape_ranges(text: &str, store: &MaskStore) -> Vec<(usize, usize)> {
    if !store.has_shapes() {
        return Vec::new();
    }
    let shapes = store.snapshot_shapes();
    let mut ranges = Vec::new();
    for (fake, _) in &shapes {
        let mut from = 0;
        while let Some(rel) = text[from..].find(fake.as_str()) {
            let start = from + rel;
            let end = start + fake.len();
            ranges.push((start, end));
            from = end;
        }
    }
    ranges
}

/// 在单段文本里把所有保形假密钥换回原值，返回 `(还原后文本, 还原次数)`。
pub(crate) fn restore_shapes_in(text: &str, shapes: &[(String, String)], escaped: bool) -> (String, usize) {
    if shapes.is_empty() {
        return (text.to_string(), 0);
    }
    let mut matches: Vec<(usize, usize, &str)> = Vec::new();
    for (fake, original) in shapes {
        if fake.is_empty() {
            continue;
        }
        let mut from = 0;
        while let Some(rel) = text[from..].find(fake.as_str()) {
            let start = from + rel;
            let end = start + fake.len();
            matches.push((start, end, original.as_str()));
            from = end;
        }
    }
    if matches.is_empty() {
        return (text.to_string(), 0);
    }
    matches.sort_by(|a, b| a.0.cmp(&b.0).then(b.1.cmp(&a.1)));
    let mut out = String::with_capacity(text.len());
    let mut cursor = 0usize;
    let mut count = 0usize;
    for (start, end, original) in matches {
        if start < cursor {
            continue;
        }
        out.push_str(&text[cursor..start]);
        if escaped {
            out.push_str(&super::restore::json_escape_inner(original));
        } else {
            out.push_str(original);
        }
        cursor = end;
        count += 1;
    }
    out.push_str(&text[cursor..]);
    (out, count)
}

/// 检测文本尾部是否是某个保形假密钥的真前缀（供 SSE 流式跨块保留）。
pub(crate) fn shape_tail_start(text: &str, shapes: &[(String, String)]) -> Option<usize> {
    if shapes.is_empty() || text.is_empty() {
        return None;
    }
    let bytes = text.as_bytes();
    let max_len = shapes.iter().map(|(f, _)| f.len()).max().unwrap_or(0);
    let scan_from = bytes.len().saturating_sub(max_len);
    for start in scan_from..bytes.len() {
        if !text.is_char_boundary(start) {
            continue;
        }
        let suffix = &text[start..];
        if suffix.len() < 3 {
            continue;
        }
        if shapes
            .iter()
            .any(|(fake, _)| fake.len() > suffix.len() && fake.starts_with(suffix))
        {
            return Some(start);
        }
    }
    None
}
