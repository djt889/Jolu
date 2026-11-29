//! 个人信息核心规则（EMAIL / PHONE / ID_CARD / BANK_CARD）与 10 项可开关子分类。

use std::net::{Ipv4Addr, Ipv6Addr};
use std::sync::LazyLock;

use chrono::{Datelike, Utc};
use regex::Regex;

use crate::infra::redact::{collect_card_ranges, collect_idcard_ranges};

use super::config::MaskConfig;
use super::custom::{Span, BY_RULE};

/// 常见代码/文档文件扩展名，防止 `@AGENTS.md`、`@2x.png` 等被误判为邮箱。
const FILE_EXTS: [&str; 44] = [
    "md", "txt", "json", "yaml", "yml", "toml", "xml", "html", "htm", "css", "scss", "js", "mjs",
    "cjs", "ts", "tsx", "jsx", "rs", "go", "py", "java", "kt", "swift", "rb", "php", "sh", "zsh",
    "bash", "ps1", "bat", "cmd", "sql", "env", "lock", "log", "csv", "png", "jpg", "jpeg", "gif",
    "svg", "webp", "pdf", "zip",
];

const EXAMPLE_DOMAINS: [&str; 5] = [
    "example.com",
    "example.org",
    "example.net",
    "localhost",
    "invalid",
];

const PUBLIC_DNS_V4: [&str; 14] = [
    "1.1.1.1", "1.0.0.1", "8.8.8.8", "8.8.4.4", "9.9.9.9", "149.112.112.112", "208.67.222.222",
    "208.67.220.220", "114.114.114.114", "114.114.115.115", "223.5.5.5", "223.6.6.6",
    "119.29.29.29", "180.76.76.76",
];

const NOT_HOME_USERS: [&str; 16] = [
    "root", "admin", "administrator", "public", "default", "guest", "shared", "users", "user",
    "ubuntu", "ec2-user", "runner", "vscode", "node", "app", "all",
];

const NOT_HOSTS: [&str; 10] = [
    "localhost", "github.com", "gitlab.com", "bitbucket.org", "example.com", "host", "hostname",
    "server", "remote", "local",
];

static PHONE_RE: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"(?:\+?86[\-\s]?)?(1[3-9]\d{9})").unwrap());
static SSN_RE: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"\b(\d{3}-\d{2}-\d{4})\b").unwrap());
static PASSPORT_RE: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"(?i)(?:passport|reisepass|护照|パスポート)\s*(?:no\.?|number|号|#)?\s*[:：=]?\s*([A-Z0-9]{6,9})\b").unwrap()
});
static IBAN_RE: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"\b([A-Z]{2}\d{2}[A-Z0-9 ]{11,34})\b").unwrap());
static BIRTHDAY_RE: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"(?i)(?:birthday|birth\s*date|dob|born|生日|出生日期|誕生日)\s*[:：=是为]?\s*(\d{4}[-/.年]\d{1,2}[-/.月]\d{1,2}日?)").unwrap()
});
static MAC_RE: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"\b([0-9A-Fa-f]{2}(?:[:-][0-9A-Fa-f]{2}){5})\b").unwrap()
});
static SERIAL_RE: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"(?i)(?:S/N|serial(?:\s*number|\s*no\.?)?|序列号)\s*[:：=#]?\s*([A-Z0-9][A-Z0-9\-]{5,24})\b").unwrap()
});
static HOME_RE: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"(?:/Users/|/home/|(?i:[A-Z]:\\Users\\)|(?i:[A-Z]:/Users/))([A-Za-z0-9._\-\p{Han}]{2,32})").unwrap()
});
static USERHOST_RE: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"(?i)(?:ssh|scp|sftp|rsync|mosh)\s+(?:-[A-Za-z0-9]+\s+)*([A-Za-z_][A-Za-z0-9._\-]{1,31})@([A-Za-z0-9][A-Za-z0-9.\-]{1,63})").unwrap()
});
static HOSTLINE_RE: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"(?m)^\s*(?:HostName|HOSTNAME|hostname)\s*[:=\s]\s*([A-Za-z0-9][A-Za-z0-9.\-]{2,63})\s*$").unwrap()
});
static IPV4_RE: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"\b(\d{1,3}(?:\.\d{1,3}){3})\b").unwrap());
static IPV6_RE: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"\b((?:[0-9A-Fa-f]{1,4}:){2,7}[0-9A-Fa-f]{1,4}|(?:[0-9A-Fa-f]{1,4}:){1,6}:[0-9A-Fa-f]{1,4})\b").unwrap()
});
static BUCKET_SCHEME_RE: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"(?i)\b(?:s3|gs|oss|cos|obs|r2)://([a-z0-9][a-z0-9.\-]{2,62})").unwrap()
});
static BUCKET_HOST_RE: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"(?i)\b([a-z0-9][a-z0-9\-]{2,62})\.(?:s3(?:[.\-][a-z0-9\-]+)?\.amazonaws\.com|storage\.googleapis\.com|oss-[a-z0-9\-]+\.aliyuncs\.com|cos\.[a-z0-9\-]+\.myqcloud\.com|blob\.core\.windows\.net)\b").unwrap()
});

/// 收集全部个人信息命中（受 `cfg.personal` 及 10 项 `cfg.category_on(...)` 控制）。
pub(crate) fn collect_personal_spans(text: &str, cfg: &MaskConfig, out: &mut Vec<Span>) {
    if !cfg.personal {
        return;
    }
    let bytes = text.as_bytes();
    email_spans(text, out);
    phone_spans(text, out);
    card_spans(bytes, out);
    idcard_spans(bytes, out);

    if cfg.category_on("ssn") {
        ssn_spans(text, out);
    }
    if cfg.category_on("passport") {
        passport_spans(text, out);
    }
    if cfg.category_on("iban") {
        iban_spans(text, out);
    }
    if cfg.category_on("birthday") {
        birthday_spans(text, out);
    }
    if cfg.category_on("mac") {
        mac_spans(text, out);
    }
    if cfg.category_on("serial") {
        serial_spans(text, out);
    }
    if cfg.category_on("home") {
        home_spans(text, out);
    }
    if cfg.category_on("userhost") {
        userhost_spans(text, out);
    }
    if cfg.category_on("ip") {
        ip_spans(text, out);
    }
    if cfg.category_on("bucket") {
        bucket_spans(text, out);
    }
}

fn is_local_char(c: u8) -> bool {
    c.is_ascii_alphanumeric() || matches!(c, b'.' | b'_' | b'%' | b'+' | b'-')
}

/// 邮箱检测：排除 `git@`、文件扩展名（`@AGENTS.md`、`@2x.png`）、`noreply` 与 URL `user:pass@host`。
pub(crate) fn email_spans(text: &str, spans: &mut Vec<Span>) {
    let bytes = text.as_bytes();
    const LOCAL_MAX: usize = 64;
    const DOMAIN_MAX: usize = 255;
    for at in 0..bytes.len() {
        if bytes[at] != b'@' {
            continue;
        }
        let mut ls = at;
        while ls > 0 && at - ls < LOCAL_MAX && is_local_char(bytes[ls - 1]) {
            ls -= 1;
        }
        if ls == at {
            continue;
        }
        // URL userinfo 里的 `user:pass@host` 不是邮箱
        if ls > 0 && bytes[ls - 1] == b':' {
            continue;
        }
        let ds = at + 1;
        let mut de = ds;
        let mut labels = 1usize;
        let mut tld_start = ds;
        while de < bytes.len() && de - ds < DOMAIN_MAX {
            let c = bytes[de];
            if c == b'.' {
                if de == ds || bytes[de - 1] == b'.' {
                    break;
                }
                labels += 1;
                de += 1;
                tld_start = de;
                continue;
            }
            if c.is_ascii_alphanumeric() || c == b'-' {
                de += 1;
                continue;
            }
            break;
        }
        if labels < 2 || de == tld_start {
            continue;
        }
        let tld = &text[tld_start..de];
        if tld.len() < 2 || tld.len() > 24 || !tld.bytes().all(|b| b.is_ascii_alphabetic()) {
            continue;
        }
        let local = &text[ls..at];
        let domain = &text[ds..de];
        if !real_email(local, domain, tld) {
            continue;
        }
        spans.push(Span { start: ls, end: de, kind: "EMAIL".into(), by: BY_RULE });
    }
}

fn real_email(local: &str, domain: &str, tld: &str) -> bool {
    let local_lower = local.to_ascii_lowercase();
    let domain_lower = domain.to_ascii_lowercase();
    let tld_lower = tld.to_ascii_lowercase();
    if local_lower == "git" || local_lower.contains("noreply") || local_lower == "no-reply" {
        return false;
    }
    if FILE_EXTS.contains(&tld_lower.as_str()) {
        return false;
    }
    // 排除纯示例占位邮箱（保留 example.com 给测试与显式测试需求? Wait: check existing tests!）
    // 注意：既有单测使用 `alice.test+dev@example.com` / `bob@example.com`，因此不把 example.com 写死在黑名单里；
    // 只排除明确无效域（localhost / invalid）
    if EXAMPLE_DOMAINS[3..].contains(&domain_lower.as_str()) {
        return false;
    }
    true
}

fn phone_spans(text: &str, spans: &mut Vec<Span>) {
    let bytes = text.as_bytes();
    for mat in PHONE_RE.find_iter(text) {
        let s = mat.start();
        let e = mat.end();
        if s > 0 && (bytes[s - 1].is_ascii_alphanumeric() || bytes[s - 1] == b'_') {
            continue;
        }
        if e < bytes.len() && (bytes[e].is_ascii_alphanumeric() || bytes[e] == b'_') {
            continue;
        }
        spans.push(Span { start: s, end: e, kind: "PHONE".into(), by: BY_RULE });
    }
}

pub(crate) fn card_spans(text: &[u8], spans: &mut Vec<Span>) {
    let mut ranges = Vec::new();
    collect_card_ranges(text, &mut ranges);
    spans.extend(
        ranges
            .into_iter()
            .map(|(start, end)| Span { start, end, kind: "BANK_CARD".into(), by: BY_RULE }),
    );
}

pub(crate) fn idcard_spans(text: &[u8], spans: &mut Vec<Span>) {
    let mut ranges = Vec::new();
    collect_idcard_ranges(text, &mut ranges);
    spans.extend(
        ranges
            .into_iter()
            .map(|(start, end)| Span { start, end, kind: "ID_CARD".into(), by: BY_RULE }),
    );
}

fn ssn_spans(text: &str, spans: &mut Vec<Span>) {
    for caps in SSN_RE.captures_iter(text) {
        let Some(mat) = caps.get(1) else { continue };
        let s = mat.as_str();
        let area: u32 = s[0..3].parse().unwrap_or(0);
        let group: u32 = s[4..6].parse().unwrap_or(0);
        let serial: u32 = s[7..11].parse().unwrap_or(0);
        if area == 0 || area == 666 || area >= 900 || group == 0 || serial == 0 {
            continue;
        }
        if s == "123-45-6789" || s == "078-05-1120" {
            continue;
        }
        spans.push(Span { start: mat.start(), end: mat.end(), kind: "SSN".into(), by: BY_RULE });
    }
}

fn passport_spans(text: &str, spans: &mut Vec<Span>) {
    for caps in PASSPORT_RE.captures_iter(text) {
        let Some(mat) = caps.get(1) else { continue };
        let val = mat.as_str();
        let digits = val.bytes().filter(|b| b.is_ascii_digit()).count();
        let all_same = val.bytes().all(|b| b == val.as_bytes()[0]);
        if digits >= 5 && !all_same {
            spans.push(Span {
                start: mat.start(),
                end: mat.end(),
                kind: "PASSPORT".into(),
                by: BY_RULE,
            });
        }
    }
}

fn iban_country_len(code: &str) -> Option<usize> {
    Some(match code {
        "AL" | "CY" | "HU" | "DO" => 28,
        "AD" | "CZ" | "MD" | "PK" | "RO" | "SA" | "SK" | "ES" | "SE" | "TN" | "VG" => 24,
        "AT" | "EE" | "KZ" | "LT" | "LU" | "XK" => 20,
        "AZ" | "BH" | "CR" | "GE" | "GI" | "IQ" | "IE" | "GB" | "HR" | "LV" | "LI" | "ME"
        | "RS" | "CH" | "TL" => match code {
            "CR" | "BH" | "GE" | "IE" | "GB" => 22,
            "HR" | "LV" | "LI" | "CH" => 21,
            "GI" | "IQ" | "TL" => 23,
            "AZ" => 28,
            _ => 22,
        },
        "BE" => 16,
        "DE" | "BA" | "DK" | "FO" | "FI" | "GL" | "NL" | "SI" => match code {
            "DE" => 22,
            "DK" | "FO" | "FI" | "GL" | "NL" => 18,
            "SI" => 19,
            _ => 20,
        },
        "FR" | "GR" | "IT" | "MC" | "SM" => 27,
        "NO" => 15,
        "PL" => 28,
        "PT" => 25,
        "TR" => 26,
        _ => return None,
    })
}

fn iban_mod97(compact: &str) -> bool {
    if compact.len() < 15 || compact.len() > 34 {
        return false;
    }
    let Some(expected) = iban_country_len(&compact[..2]) else { return false };
    if compact.len() != expected {
        return false;
    }
    let rearranged = format!("{}{}", &compact[4..], &compact[..4]);
    let mut rem: u32 = 0;
    for b in rearranged.bytes() {
        if b.is_ascii_digit() {
            rem = (rem * 10 + u32::from(b - b'0')) % 97;
        } else if b.is_ascii_uppercase() {
            let val = u32::from(b - b'A' + 10);
            rem = (rem * 100 + val) % 97;
        } else {
            return false;
        }
    }
    rem == 1
}

fn iban_spans(text: &str, spans: &mut Vec<Span>) {
    for caps in IBAN_RE.captures_iter(text) {
        let Some(mat) = caps.get(1) else { continue };
        let raw = mat.as_str().trim_end();
        let compact: String = raw.chars().filter(|c| !c.is_ascii_whitespace()).collect();
        if iban_mod97(&compact) {
            spans.push(Span {
                start: mat.start(),
                end: mat.start() + raw.len(),
                kind: "IBAN".into(),
                by: BY_RULE,
            });
        }
    }
}

fn birthday_spans(text: &str, spans: &mut Vec<Span>) {
    let today_year = Utc::now().year() as u32;
    for caps in BIRTHDAY_RE.captures_iter(text) {
        let Some(mat) = caps.get(1) else { continue };
        let raw = mat.as_str();
        let nums: Vec<u32> = raw
            .split(|c: char| !c.is_ascii_digit())
            .filter(|s| !s.is_empty())
            .filter_map(|s| s.parse().ok())
            .collect();
        if nums.len() != 3 {
            continue;
        }
        let (y, m, d) = (nums[0], nums[1], nums[2]);
        // 必须早于当前年份至少 1 年，避免误伤日志日期或近期日程
        if (1900..today_year).contains(&y) && (1..=12).contains(&m) && (1..=31).contains(&d) {
            spans.push(Span {
                start: mat.start(),
                end: mat.end(),
                kind: "BIRTHDAY".into(),
                by: BY_RULE,
            });
        }
    }
}

fn mac_spans(text: &str, spans: &mut Vec<Span>) {
    for caps in MAC_RE.captures_iter(text) {
        let Some(mat) = caps.get(1) else { continue };
        let val = mat.as_str();
        let lower = val.to_ascii_lowercase();
        if lower == "00:00:00:00:00:00"
            || lower == "ff:ff:ff:ff:ff:ff"
            || lower == "00-00-00-00-00-00"
            || lower == "ff-ff-ff-ff-ff-ff"
        {
            continue;
        }
        // 必须含 a-f 十六进制字母，避免纯数字串误报
        if !lower.bytes().any(|b| matches!(b, b'a'..=b'f')) {
            continue;
        }
        spans.push(Span { start: mat.start(), end: mat.end(), kind: "MAC".into(), by: BY_RULE });
    }
}

fn serial_spans(text: &str, spans: &mut Vec<Span>) {
    for caps in SERIAL_RE.captures_iter(text) {
        let Some(mat) = caps.get(1) else { continue };
        let val = mat.as_str();
        let has_digit = val.bytes().any(|b| b.is_ascii_digit());
        let all_same = val.bytes().all(|b| b == val.as_bytes()[0]);
        if has_digit && !all_same {
            spans.push(Span {
                start: mat.start(),
                end: mat.end(),
                kind: "SERIAL".into(),
                by: BY_RULE,
            });
        }
    }
}

fn home_spans(text: &str, spans: &mut Vec<Span>) {
    for caps in HOME_RE.captures_iter(text) {
        let Some(mat) = caps.get(1) else { continue };
        let name = mat.as_str();
        if NOT_HOME_USERS.contains(&name.to_ascii_lowercase().as_str()) {
            continue;
        }
        spans.push(Span {
            start: mat.start(),
            end: mat.end(),
            kind: "USERNAME".into(),
            by: BY_RULE,
        });
    }
}

fn userhost_spans(text: &str, spans: &mut Vec<Span>) {
    for caps in USERHOST_RE.captures_iter(text) {
        if let Some(u) = caps.get(1) {
            if !NOT_HOME_USERS.contains(&u.as_str().to_ascii_lowercase().as_str()) {
                spans.push(Span {
                    start: u.start(),
                    end: u.end(),
                    kind: "USERNAME".into(),
                    by: BY_RULE,
                });
            }
        }
        if let Some(h) = caps.get(2) {
            if !NOT_HOSTS.contains(&h.as_str().to_ascii_lowercase().as_str()) {
                spans.push(Span {
                    start: h.start(),
                    end: h.end(),
                    kind: "HOSTNAME".into(),
                    by: BY_RULE,
                });
            }
        }
    }
    for caps in HOSTLINE_RE.captures_iter(text) {
        let Some(h) = caps.get(1) else { continue };
        if !NOT_HOSTS.contains(&h.as_str().to_ascii_lowercase().as_str()) {
            spans.push(Span {
                start: h.start(),
                end: h.end(),
                kind: "HOSTNAME".into(),
                by: BY_RULE,
            });
        }
    }
}

fn is_public_v4(ip: Ipv4Addr) -> bool {
    let o = ip.octets();
    if ip.is_private()
        || ip.is_loopback()
        || ip.is_link_local()
        || ip.is_broadcast()
        || ip.is_multicast()
        || ip.is_unspecified()
        || ip.is_documentation()
    {
        return false;
    }
    // 排除 CGNAT (100.64.0.0/10) 与基准测试段 (198.18.0.0/15)
    if (o[0] == 100 && (64..=127).contains(&o[1])) || (o[0] == 198 && (o[1] == 18 || o[1] == 19)) {
        return false;
    }
    !PUBLIC_DNS_V4.contains(&ip.to_string().as_str())
}

fn is_public_v6(ip: Ipv6Addr) -> bool {
    let s = ip.segments();
    let unique_local = (s[0] & 0xfe00) == 0xfc00;
    let link_local = (s[0] & 0xffc0) == 0xfe80;
    let doc = s[0] == 0x2001 && s[1] == 0x0db8;
    !(ip.is_loopback() || ip.is_unspecified() || ip.is_multicast() || unique_local || link_local || doc)
}

fn near_version_word(text: &str, start: usize) -> bool {
    let from = super::rules::floor_boundary(text, start.saturating_sub(18));
    let prefix = text[from..start].to_ascii_lowercase();
    ["version", "ver", "release", "build", "rev", "版本", "v"]
        .iter()
        .any(|w| prefix.contains(w))
}

fn ip_spans(text: &str, spans: &mut Vec<Span>) {
    for caps in IPV4_RE.captures_iter(text) {
        let Some(mat) = caps.get(1) else { continue };
        let Ok(ip) = mat.as_str().parse::<Ipv4Addr>() else { continue };
        if !is_public_v4(ip) || near_version_word(text, mat.start()) {
            continue;
        }
        spans.push(Span { start: mat.start(), end: mat.end(), kind: "IP".into(), by: BY_RULE });
    }
    if text.contains(':') {
        for caps in IPV6_RE.captures_iter(text) {
            let Some(mat) = caps.get(1) else { continue };
            let Ok(ip) = mat.as_str().parse::<Ipv6Addr>() else { continue };
            if is_public_v6(ip) {
                spans.push(Span {
                    start: mat.start(),
                    end: mat.end(),
                    kind: "IP".into(),
                    by: BY_RULE,
                });
            }
        }
    }
}

fn bucket_spans(text: &str, spans: &mut Vec<Span>) {
    for caps in BUCKET_SCHEME_RE.captures_iter(text) {
        let Some(mat) = caps.get(1) else { continue };
        let name = mat.as_str().to_ascii_lowercase();
        if !matches!(name.as_str(), "my-bucket" | "example-bucket" | "bucket-name" | "test-bucket") {
            spans.push(Span {
                start: mat.start(),
                end: mat.end(),
                kind: "BUCKET".into(),
                by: BY_RULE,
            });
        }
    }
    for caps in BUCKET_HOST_RE.captures_iter(text) {
        let Some(mat) = caps.get(1) else { continue };
        let name = mat.as_str().to_ascii_lowercase();
        if !matches!(name.as_str(), "my-bucket" | "example-bucket" | "bucket-name" | "test-bucket") {
            spans.push(Span {
                start: mat.start(),
                end: mat.end(),
                kind: "BUCKET".into(),
                by: BY_RULE,
            });
        }
    }
}
