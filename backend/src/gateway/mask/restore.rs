//! 响应侧回填：JSON 语义还原（含嵌套参数双层转义）、模型改写容错与 SSE 事件帧流式还原。

use std::sync::LazyLock;

use regex::Regex;
use serde_json::Value;

use super::json::{is_kept_key, is_nested_json_key};
use super::shape::{restore_shapes_in, shape_tail_start};
use super::store::MaskStore;

/// 匹配占位符本体：`[A-Za-z][A-Za-z0-9_]*_[A-Za-z2-7]{8}`（大小写无关，容忍模型改写空格/花括号）。
static PLACEHOLDER_BODY_RE: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"(?i)[A-Za-z][A-Za-z0-9_]{0,23}_[A-Za-z2-7]{8}").unwrap());

/// 把原值按 JSON 字符串内部规则转义（去掉外围引号），供 `arguments` / `partial_json` 嵌套 JSON 还原使用。
pub(crate) fn json_escape_inner(original: &str) -> String {
    let encoded = serde_json::to_string(original).unwrap_or_else(|_| format!("\"{original}\""));
    encoded[1..encoded.len() - 1].to_string()
}

fn is_word_byte(b: u8) -> bool {
    b.is_ascii_alphanumeric() || b == b'_'
}

/// 检查匹配到的 `KIND_xxxxxxxx` 外围是否有配对或容错花括号（`{{ KIND_xxx }}`、`{KIND_xxx}`、`{{KIND_xxx}`、`{KIND_xxx}}`、裸 `KIND_xxx`）。
/// 保留单侧孤立 `{` 或 `}`（如代码里 `{API_KEY_xxxxxxxx`）。
fn expand_braces(text: &str, body_start: usize, body_end: usize) -> (usize, usize) {
    let bytes = text.as_bytes();
    let mut ls = body_start;
    while ls > 0 && bytes[ls - 1] == b' ' {
        ls -= 1;
    }
    let mut left_braces = 0usize;
    let mut p = ls;
    while p > 0 && left_braces < 2 && bytes[p - 1] == b'{' {
        p -= 1;
        left_braces += 1;
    }

    let mut re = body_end;
    while re < bytes.len() && bytes[re] == b' ' {
        re += 1;
    }
    let mut right_braces = 0usize;
    let mut q = re;
    while q < bytes.len() && right_braces < 2 && bytes[q] == b'}' {
        q += 1;
        right_braces += 1;
    }

    match (left_braces, right_braces) {
        (0, 0) => (body_start, body_end),
        (1, 0) | (0, 1) => (body_start, body_end), // 单侧单括号：保留代码结构里的花括号
        _ => (p, q),
    }
}

/// 在单段文本中还原保形假密钥和占位符（含改写容错），返回 `(还原文本, 还原处数)`。
pub(crate) fn restore_text_with_count(
    store: &MaskStore,
    text: &str,
    escaped: bool,
) -> (String, usize) {
    let mut total = 0usize;
    let working = if store.has_shapes() {
        let shapes = store.snapshot_shapes();
        let (after_shapes, n) = restore_shapes_in(text, &shapes, escaped);
        total += n;
        after_shapes
    } else {
        text.to_string()
    };

    if !working.contains('_') {
        return (working, total);
    }

    let bytes = working.as_bytes();
    let mut out = String::with_capacity(working.len());
    let mut cursor = 0usize;

    for mat in PLACEHOLDER_BODY_RE.find_iter(&working) {
        let bs = mat.start();
        let be = mat.end();
        if bs < cursor {
            continue;
        }
        if bs > 0 && is_word_byte(bytes[bs - 1]) {
            continue;
        }
        if be < bytes.len() && is_word_byte(bytes[be]) {
            continue;
        }
        let Some((kind_raw, hash_raw)) = mat.as_str().rsplit_once('_') else {
            continue;
        };
        let canonical = format!(
            "{{{{{}_{}}}}}",
            kind_raw.to_ascii_uppercase(),
            hash_raw.to_ascii_lowercase()
        );
        let Some(original) = store.lookup(&canonical) else {
            continue;
        };
        let (full_start, full_end) = expand_braces(&working, bs, be);
        if full_start < cursor {
            continue;
        }
        out.push_str(&working[cursor..full_start]);
        if escaped {
            out.push_str(&json_escape_inner(&original));
        } else {
            out.push_str(&original);
        }
        cursor = full_end;
        total += 1;
    }

    if total == 0 || cursor == 0 {
        return (working, total);
    }
    out.push_str(&working[cursor..]);
    (out, total)
}

/// 递归还原 JSON 树里的全部字符串节点，嵌套参数字段开启双重转义。
pub(crate) fn restore_json_value(
    store: &MaskStore,
    val: &mut Value,
    key: Option<&str>,
    event_type: &str,
) -> usize {
    match val {
        Value::String(s) => {
            let escaped = key.is_some_and(|k| is_nested_json_key(k, event_type));
            let (next, n) = restore_text_with_count(store, s, escaped);
            if n > 0 {
                *s = next;
            }
            n
        }
        Value::Array(items) => items
            .iter_mut()
            .map(|item| restore_json_value(store, item, None, event_type))
            .sum(),
        Value::Object(map) => {
            let ev = map
                .get("type")
                .and_then(Value::as_str)
                .unwrap_or(event_type)
                .to_string();
            let mut sum = 0;
            for (k, v) in map.iter_mut() {
                sum += restore_json_value(store, v, Some(k), &ev);
            }
            sum
        }
        _ => 0,
    }
}

/// 整包 JSON / 文本响应回填：合法 JSON 走语义节点还原，非 JSON 退化为纯文本还原。
pub(crate) fn restore_body_bytes(store: &MaskStore, bytes: &[u8]) -> (Vec<u8>, usize) {
    let Ok(text) = std::str::from_utf8(bytes) else {
        return (bytes.to_vec(), 0);
    };
    if let Ok(mut value) = serde_json::from_str::<Value>(text) {
        let count = restore_json_value(store, &mut value, None, "");
        if count == 0 {
            return (bytes.to_vec(), 0);
        }
        return (value.to_string().into_bytes(), count);
    }
    let (restored, count) = restore_text_with_count(store, text, false);
    if count == 0 {
        (bytes.to_vec(), 0)
    } else {
        (restored.into_bytes(), count)
    }
}

/* ───────────────────── SSE 跨块尾部检测（brace / word / shape） ───────────────────── */

fn brace_tail_start(text: &str) -> Option<usize> {
    let bytes = text.as_bytes();
    let max_scan = 44usize;
    let from = bytes.len().saturating_sub(max_scan);
    for p in (from..bytes.len()).rev() {
        if bytes[p] != b'{' {
            continue;
        }
        let tail = &text[p..];
        let inner = tail
            .strip_prefix("{{")
            .or_else(|| tail.strip_prefix('{'))
            .unwrap_or("")
            .trim_start_matches(' ');
        // 允许末尾恰好是 `{` 或 `{{` 或已写到 `KIND_hash` 甚至带一个 `}`
        let stripped = inner.strip_suffix('}').unwrap_or(inner).trim_end_matches(' ');
        let valid_prefix = stripped
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'_');
        if valid_prefix && !tail.ends_with("}}") {
            // 如果前一个字节也是 `{`，退到第一个 `{`
            let start = if p > 0 && bytes[p - 1] == b'{' { p - 1 } else { p };
            return Some(start);
        }
    }
    None
}

fn word_tail_start(text: &str, kinds: &[String]) -> Option<usize> {
    if kinds.is_empty() || text.is_empty() {
        return None;
    }
    let bytes = text.as_bytes();
    let mut start = bytes.len();
    while start > 0 && is_word_byte(bytes[start - 1]) {
        start -= 1;
    }
    if start == bytes.len() {
        return None;
    }
    let tail = &text[start..];
    // 仅匹配大写开头的占位符前缀（对齐 magpie wordTail，避免普通英文单词如 "user"/"id" 触发误挂起）
    if tail.len() < 2 || !tail.as_bytes()[0].is_ascii_uppercase() {
        return None;
    }
    let upper = tail.to_ascii_uppercase();
    for kind in kinds {
        let prefix = format!("{kind}_");
        if prefix.starts_with(&upper) && upper.len() <= prefix.len() {
            return Some(start);
        }
        if let Some(after) = upper.strip_prefix(&prefix) {
            if after.len() < 8
                && after
                    .bytes()
                    .all(|b| matches!(b, b'A'..=b'Z' | b'2'..=b'7'))
            {
                return Some(start);
            }
        }
    }
    None
}

fn partial_tail_start(text: &str, store: &MaskStore) -> Option<usize> {
    let mut best: Option<usize> = brace_tail_start(text);
    let kinds = store.snapshot_kinds();
    if let Some(w) = word_tail_start(text, &kinds) {
        best = Some(best.map_or(w, |b| b.min(w)));
    }
    if store.has_shapes() {
        let shapes = store.snapshot_shapes();
        if let Some(s) = shape_tail_start(text, &shapes) {
            best = Some(best.map_or(s, |b| b.min(s)));
        }
    }
    best
}

/* ───────────────────── SSE 事件帧状态机（支持 : keepalive 透传与跨事件拼尾） ───────────────────── */

#[derive(Clone, Debug, PartialEq, Eq)]
enum PathSeg {
    Key(String),
    Index(usize),
}

struct PendingFrame {
    ctx: String,
    path: Vec<PathSeg>,
    tail: String,
    full_frame: Vec<u8>,
    full_count: usize,
    cut_frame: Vec<u8>,
    cut_count: usize,
}

pub(crate) struct SseRestorer<'a> {
    store: &'a MaskStore,
    buf: Vec<u8>,
    pending: Option<PendingFrame>,
    restored: usize,
}

impl<'a> SseRestorer<'a> {
    pub(crate) fn new(store: &'a MaskStore) -> Self {
        Self { store, buf: Vec::new(), pending: None, restored: 0 }
    }

    pub(crate) fn restored_count(&self) -> usize {
        self.restored
    }

    pub(crate) fn feed(&mut self, chunk: &[u8]) -> Vec<u8> {
        self.buf.extend_from_slice(chunk);
        let mut out = Vec::new();
        loop {
            // 1. 立即透传 SSE 注释行（如 `: keepalive\n`），不阻塞也不扰动 pending
            if let Some(n) = leading_comment_len(&self.buf) {
                out.extend_from_slice(&self.buf[..n]);
                self.buf.drain(..n);
                continue;
            }
            // 2. 等待完整事件帧（`\n\n` 或 `\r\n\r\n`）
            let Some((frame_end, delim_len)) = find_event_end(&self.buf) else {
                break;
            };
            let frame_bytes: Vec<u8> = self.buf.drain(..frame_end + delim_len).collect();
            self.process_frame(&frame_bytes, &mut out);
        }
        out
    }

    pub(crate) fn finish(&mut self) -> Vec<u8> {
        let mut out = Vec::new();
        if let Some(p) = self.pending.take() {
            self.restored += p.full_count;
            out.extend_from_slice(&p.full_frame);
        }
        if !self.buf.is_empty() {
            let rem = std::mem::take(&mut self.buf);
            let (restored, n) = restore_body_bytes(self.store, &rem);
            self.restored += n;
            out.extend_from_slice(&restored);
        }
        out
    }

    fn process_frame(&mut self, frame: &[u8], out: &mut Vec<u8>) {
        let Ok(text) = std::str::from_utf8(frame) else {
            self.flush_pending_full(out);
            out.extend_from_slice(frame);
            return;
        };
        let Some((event_name, pre, data_str, post)) = split_sse_data(text) else {
            self.flush_pending_full(out);
            let (restored, n) = restore_text_with_count(self.store, text, false);
            self.restored += n;
            out.extend_from_slice(restored.as_bytes());
            return;
        };
        let Ok(mut json_val) = serde_json::from_str::<Value>(data_str) else {
            self.flush_pending_full(out);
            let (restored, n) = restore_text_with_count(self.store, text, false);
            self.restored += n;
            out.extend_from_slice(restored.as_bytes());
            return;
        };

        let ctx = format!("{event_name}|{}", event_ctx(&json_val));
        let mut had_carry = false;
        if let Some(p) = self.pending.take() {
            if p.ctx == ctx && prepend_at_path(&mut json_val, &p.path, &p.tail) {
                self.restored += p.cut_count;
                out.extend_from_slice(&p.cut_frame);
                had_carry = true;
            } else {
                self.restored += p.full_count;
                out.extend_from_slice(&p.full_frame);
            }
        }

        // 先在还原前的原始 JSON 叶子上检测残缺尾部，避免已还原原值末尾恰好含 `{` 时误挂起
        if let Some((path, split, tail)) = find_tail_leaf(&json_val, self.store) {
            let mut cut_val = json_val.clone();
            truncate_at_path(&mut cut_val, &path, split);
            let cut_count = restore_json_value(self.store, &mut cut_val, None, "");
            let mut full_val = json_val;
            let full_count = restore_json_value(self.store, &mut full_val, None, "");
            let full_frame = format!("{pre}{}{post}", full_val).into_bytes();
            let cut_frame = format!("{pre}{}{post}", cut_val).into_bytes();
            self.pending = Some(PendingFrame {
                ctx,
                path,
                tail,
                full_frame,
                full_count,
                cut_frame,
                cut_count,
            });
            return;
        }

        let mut full_val = json_val;
        let full_count = restore_json_value(self.store, &mut full_val, None, "");

        if full_count == 0 && !had_carry {
            // 零改动快路径：原字节透传，保持原始排版与字段顺序
            out.extend_from_slice(frame);
        } else {
            self.restored += full_count;
            out.extend_from_slice(pre.as_bytes());
            out.extend_from_slice(full_val.to_string().as_bytes());
            out.extend_from_slice(post.as_bytes());
        }
    }

    fn flush_pending_full(&mut self, out: &mut Vec<u8>) {
        if let Some(p) = self.pending.take() {
            self.restored += p.full_count;
            out.extend_from_slice(&p.full_frame);
        }
    }
}

fn leading_comment_len(buf: &[u8]) -> Option<usize> {
    if buf.first() != Some(&b':') {
        return None;
    }
    let nl = buf.iter().position(|&b| b == b'\n')?;
    Some(nl + 1)
}

fn find_event_end(buf: &[u8]) -> Option<(usize, usize)> {
    let mut i = 0;
    while i + 1 < buf.len() {
        if buf[i] == b'\n' && buf[i + 1] == b'\n' {
            return Some((i, 2));
        }
        if i + 3 < buf.len()
            && buf[i] == b'\r'
            && buf[i + 1] == b'\n'
            && buf[i + 2] == b'\r'
            && buf[i + 3] == b'\n'
        {
            return Some((i, 4));
        }
        i += 1;
    }
    None
}

fn split_sse_data(frame: &str) -> Option<(&str, &str, &str, &str)> {
    let mut event_name = "";
    let mut data_span: Option<(usize, usize)> = None;
    let mut data_count = 0usize;
    let mut offset = 0usize;
    for raw_line in frame.split_inclusive('\n') {
        let trimmed = raw_line.trim_end_matches(['\r', '\n']);
        if let Some(ev) = trimmed.strip_prefix("event:") {
            event_name = ev.trim();
        } else if let Some(rest) = trimmed.strip_prefix("data:") {
            data_count += 1;
            let lead = raw_line.len() - rest.len() - (raw_line.len() - trimmed.len());
            let mut val_start = offset + lead;
            if frame.as_bytes().get(val_start) == Some(&b' ') {
                val_start += 1;
            }
            let val_end = offset + trimmed.len();
            data_span = Some((val_start, val_end));
        }
        offset += raw_line.len();
    }
    if data_count != 1 {
        return None;
    }
    let (ds, de) = data_span?;
    Some((event_name, &frame[..ds], &frame[ds..de], &frame[de..]))
}

fn event_ctx(val: &Value) -> String {
    let Some(obj) = val.as_object() else { return String::new() };
    let pick = |k: &str| -> String {
        match obj.get(k) {
            Some(Value::String(s)) => s.clone(),
            Some(Value::Number(n)) => n.to_string(),
            _ => String::new(),
        }
    };
    format!(
        "{}|{}|{}|{}|{}",
        pick("type"),
        pick("item_id"),
        pick("index"),
        pick("output_index"),
        pick("content_index")
    )
}

fn find_tail_leaf(val: &Value, store: &MaskStore) -> Option<(Vec<PathSeg>, usize, String)> {
    let mut path = Vec::new();
    find_tail_rec(val, store, &mut path)
}

fn find_tail_rec(
    val: &Value,
    store: &MaskStore,
    path: &mut Vec<PathSeg>,
) -> Option<(Vec<PathSeg>, usize, String)> {
    match val {
        Value::String(s) => {
            if let Some(split) = partial_tail_start(s, store) {
                return Some((path.clone(), split, s[split..].to_string()));
            }
            None
        }
        Value::Array(items) => {
            for (i, item) in items.iter().enumerate() {
                path.push(PathSeg::Index(i));
                if let Some(found) = find_tail_rec(item, store, path) {
                    return Some(found);
                }
                path.pop();
            }
            None
        }
        Value::Object(map) => {
            for (k, v) in map {
                if is_kept_key(k) {
                    continue;
                }
                path.push(PathSeg::Key(k.clone()));
                if let Some(found) = find_tail_rec(v, store, path) {
                    return Some(found);
                }
                path.pop();
            }
            None
        }
        _ => None,
    }
}

fn get_mut_at_path<'a>(mut val: &'a mut Value, path: &[PathSeg]) -> Option<&'a mut String> {
    for seg in path {
        val = match (val, seg) {
            (Value::Object(map), PathSeg::Key(k)) => map.get_mut(k)?,
            (Value::Array(items), PathSeg::Index(i)) => items.get_mut(*i)?,
            _ => return None,
        };
    }
    match val {
        Value::String(s) => Some(s),
        _ => None,
    }
}

fn prepend_at_path(val: &mut Value, path: &[PathSeg], tail: &str) -> bool {
    let Some(target) = get_mut_at_path(val, path) else {
        return false;
    };
    target.insert_str(0, tail);
    true
}

fn truncate_at_path(val: &mut Value, path: &[PathSeg], at: usize) {
    if let Some(target) = get_mut_at_path(val, path) {
        if at <= target.len() && target.is_char_boundary(at) {
            target.truncate(at);
        }
    }
}
