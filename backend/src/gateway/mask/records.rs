//! 脱敏命中报告、内存记录环、回复回填计数与首次脱敏回调。
//!
//! 严格零明文落盘：记录只在进程内存（上限 `RECORDS_MAX` 条），且仅保留种类、长度、
//! 开头数字符（`preview`）与已脱敏的前后文片段，绝不保存原值。

use std::collections::VecDeque;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{LazyLock, Mutex, OnceLock};

/// 单次请求最多记录这么多处命中。
pub(crate) const REPORT_HITS_MAX: usize = 200;
/// 进程内存最多保留最近这么多条请求记录。
pub(crate) const RECORDS_MAX: usize = 100;
pub(crate) const CONTEXT_CHARS: usize = 24;

#[derive(Clone, Debug, serde::Serialize)]
pub struct Hit {
    pub kind: String,
    pub action: String,
    pub by: String,
    pub length: usize,
    pub preview: String,
    pub placeholder: Option<String>,
    pub left: String,
    pub right: String,
}

#[derive(Debug, Default, Clone)]
pub(crate) struct Report {
    pub hits: Vec<Hit>,
    /// 实际替换为占位符/保形假值的处数
    pub masked: usize,
    /// 命中「只记录（warn）」的处数
    pub warned: usize,
    /// 命中「拦下（block）」的种类列表（去重）
    pub blocked: Vec<String>,
    /// 本次请求脱敏耗时（微秒）
    pub took_us: u64,
}

#[derive(Clone, Debug, serde::Serialize)]
pub struct MaskRecord {
    pub id: u64,
    pub at_ms: i64,
    /// 协议入口（messages / chat / responses / gemini / search）
    pub entry: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub agent: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub source: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub model: Option<String>,
    pub blocked: bool,
    pub masked: usize,
    pub warned: usize,
    pub restored: usize,
    pub took_us: u64,
    pub hits: Vec<Hit>,
}

/// 试跑预览返回给前端的无副作用结果。
#[derive(Clone, Debug, serde::Serialize)]
pub struct PreviewHit {
    pub kind: String,
    pub by: String,
    pub action: String,
    pub length: usize,
    pub preview: String,
    pub placeholder: Option<String>,
}

#[derive(Clone, Debug, serde::Serialize)]
pub struct PreviewResult {
    pub masked_text: String,
    pub hits: Vec<PreviewHit>,
    pub masked: usize,
    pub warned: usize,
    pub blocked: Vec<String>,
    /// 当前脱敏关闭时以默认（密钥+个人信息）演示运行
    pub demo_mode: bool,
}

pub(crate) static RECORDS: LazyLock<Mutex<VecDeque<MaskRecord>>> =
    LazyLock::new(|| Mutex::new(VecDeque::new()));
pub(crate) static RECORD_SEQ: AtomicU64 = AtomicU64::new(1);
pub(crate) static FIRST_HOOK: OnceLock<Box<dyn Fn() + Send + Sync>> = OnceLock::new();
pub(crate) static FIRST_FIRED: AtomicBool = AtomicBool::new(false);

pub(crate) fn records() -> Vec<MaskRecord> {
    RECORDS
        .lock()
        .map(|r| r.iter().rev().cloned().collect())
        .unwrap_or_default()
}

pub(crate) fn clear_records() {
    if let Ok(mut r) = RECORDS.lock() {
        r.clear();
    }
}

pub(crate) fn on_first_mask(hook: impl Fn() + Send + Sync + 'static) {
    let _ = FIRST_HOOK.set(Box::new(hook));
}

pub(crate) fn remember(
    entry: &str,
    agent: Option<String>,
    source: Option<String>,
    model: Option<String>,
    report: &Report,
) -> Option<u64> {
    if report.hits.is_empty() {
        return None;
    }
    let id = RECORD_SEQ.fetch_add(1, Ordering::Relaxed);
    let record = MaskRecord {
        id,
        at_ms: chrono::Utc::now().timestamp_millis(),
        entry: entry.to_string(),
        agent,
        source,
        model,
        blocked: !report.blocked.is_empty(),
        masked: report.masked,
        warned: report.warned,
        restored: 0,
        took_us: report.took_us,
        hits: report.hits.clone(),
    };
    if let Ok(mut r) = RECORDS.lock() {
        r.push_back(record);
        while r.len() > RECORDS_MAX {
            r.pop_front();
        }
    }
    if report.masked > 0 && !FIRST_FIRED.swap(true, Ordering::Relaxed) {
        if let Some(hook) = FIRST_HOOK.get() {
            hook();
        }
    }
    Some(id)
}

/// 上游重试/最终选路结束后回填最终来源与模型，不改变记录 ID。
pub(crate) fn settle_route(record_id: u64, source: Option<&str>, model: Option<&str>) {
    if let Ok(mut r) = RECORDS.lock() {
        if let Some(rec) = r.iter_mut().rev().find(|item| item.id == record_id) {
            if let Some(s) = source {
                rec.source = Some(s.to_string());
            }
            if let Some(m) = model {
                rec.model = Some(m.to_string());
            }
        }
    }
}

/// 响应回填结束后累加实际还回给调用方的占位符次数。
pub(crate) fn note_restored(record_id: u64, count: usize) {
    if count == 0 {
        return;
    }
    if let Ok(mut r) = RECORDS.lock() {
        if let Some(rec) = r.iter_mut().rev().find(|item| item.id == record_id) {
            rec.restored = rec.restored.saturating_add(count);
        }
    }
}

pub(crate) fn head_chars(text: &str, n: usize) -> String {
    text.chars().take(n).collect()
}

pub(crate) fn tail_chars(text: &str, n: usize) -> String {
    let count = text.chars().count();
    text.chars().skip(count.saturating_sub(n)).collect()
}

/// 原值的开头数字符提示（邮箱 2 字，其余 4 字，绝不存全文）。
pub(crate) fn preview(kind: &str, value: &str) -> String {
    let n = if kind == "EMAIL" { 2 } else { 4 };
    let shown: String = value.chars().take(n).collect();
    format!("{shown}…")
}
