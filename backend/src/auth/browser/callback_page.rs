//! 浏览器授权回环回调页：授权网站跳回 127.0.0.1 后，浏览器里看到的那一页。
//!
//! 视觉沿用启动页（`frontend/startup.html` / `startup.css`，画板 109 / 110）：
//! 一行 welcome → Jolu 艺术字 → 应用图标依次写出，下面再浮出本次回调的状态。
//! 回调页无画板，版式为「待确认」。
//!
//! 页面纯静态：不跑脚本、不引外部资源（图标内联为 data URI），
//! 所以 CSP 只放开内联样式与 data 图片。浅深色跟随浏览器的 `prefers-color-scheme`。

use base64::{engine::general_purpose::STANDARD, Engine};
use std::sync::LazyLock;

/// 回调状态决定状态徽标的颜色与图形。
#[derive(Clone, Copy)]
pub(crate) enum Tone {
    /// 授权已收到 / 成功：品牌绿对勾
    Success,
    /// 授权失败或回调无效：危险色感叹号
    Error,
    /// 与授权无关的请求：中性色圆点
    Info,
}

/// 回调页自带的 CSP：无脚本、无外链，只允许内联样式和 data 图片。
pub(crate) const CSP: &str =
    "default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'";

static ICON: LazyLock<String> = LazyLock::new(|| {
    format!(
        "data:image/png;base64,{}",
        STANDARD.encode(include_bytes!("../../../icons/128x128.png"))
    )
});

/// 生成完整 HTML。`title` / `detail` 会做转义，可以安全传入任意文字。
pub(crate) fn render(tone: Tone, title: &str, detail: &str) -> String {
    let (tone_class, glyph) = match tone {
        Tone::Success => ("success", GLYPH_CHECK),
        Tone::Error => ("error", GLYPH_ALERT),
        Tone::Info => ("info", GLYPH_DOT),
    };
    // 与授权无关的请求（Info）还在等真正的回调，不能提示关闭页面。
    let hint = match tone {
        Tone::Info => "",
        _ => "<p class=\"hint\">现在可以关闭此页面</p>",
    };
    let title = escape(title);
    let detail = escape(detail);
    let icon = ICON.as_str();
    format!(
        "<!doctype html><html lang=\"zh-CN\"><head><meta charset=\"utf-8\">\
<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\
<meta name=\"color-scheme\" content=\"light dark\">\
<title>{title} · Jolu</title><style>{STYLE}</style></head><body>\
<main class=\"page\" role=\"status\" aria-live=\"polite\">\
<div class=\"brand\" aria-hidden=\"true\">{WELCOME_SVG}{WORDMARK_SVG}\
<img class=\"icon\" src=\"{icon}\" width=\"64\" height=\"64\" alt=\"\" draggable=\"false\"></div>\
<section class=\"status {tone_class}\">\
<div class=\"badge\" aria-hidden=\"true\">{glyph}</div>\
<h1>{title}</h1><p class=\"detail\">{detail}</p>\
{hint}</section></main></body></html>"
    )
}

fn escape(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    for ch in text.chars() {
        match ch {
            '&' => out.push_str("&amp;"),
            '<' => out.push_str("&lt;"),
            '>' => out.push_str("&gt;"),
            '"' => out.push_str("&quot;"),
            '\'' => out.push_str("&#39;"),
            _ => out.push(ch),
        }
    }
    out
}

/// 颜色与启动页 `startup.css` 一致（取自设计稿变量 jolu-text / jolu-accent 与品牌渐变）。
/// 节奏也照搬启动页：welcome 擦除 → Jolu 四笔 → 图标浮现，之后状态区再浮出。
const STYLE: &str = r#"
:root{--bg:#ffffff;--text:#111111;--accent:#06c167;--muted:#8a8a8a;--border:#e4e4e7;--danger:#d66455;
--grad-a:#067a3d;--grad-b:#06c167;--grad-c:#22d3c5;--grad-d:#2563eb;--glow:rgba(6,193,103,.10);--glow-2:rgba(37,99,235,.08)}
@media (prefers-color-scheme:dark){:root{--bg:#101211;--text:#f4f4f5;--accent:#28d07e;--muted:#8e8e8e;--border:#2a2a2d;--danger:#f26d6d;
--grad-a:#3ddc97;--grad-b:#34e0bf;--grad-c:#5ad4f0;--grad-d:#7aa7ff;--glow:rgba(40,208,126,.10);--glow-2:rgba(122,167,255,.08)}}
*{box-sizing:border-box}
html,body{margin:0;min-height:100%;background:var(--bg)}
body{min-height:100vh;color:var(--text);font-family:"Segoe UI","Microsoft YaHei",sans-serif;-webkit-font-smoothing:antialiased;
background:radial-gradient(60vmax 40vmax at 30% 20%,var(--glow),transparent 70%),radial-gradient(50vmax 40vmax at 75% 85%,var(--glow-2),transparent 70%),var(--bg)}
.page{min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:44px;padding:48px 16px}
.brand{display:flex;align-items:center;gap:22px;max-width:100%}
.welcome{display:block;width:180px;height:42px;overflow:visible;flex:none}
.welcome-ink{fill:url(#welcome-gradient);opacity:0;animation:fade 100ms ease-out 30ms both}
.welcome .wipe{transform-box:view-box;transform-origin:28px 0;animation:wipe 820ms cubic-bezier(.42,0,.22,1) 50ms both}
.wordmark{display:block;width:86px;height:35px;overflow:visible;flex:none}
.wordmark .stroke{fill:none;stroke:url(#wordmark-gradient);stroke-width:3.4;stroke-linecap:round;stroke-linejoin:round;
stroke-dasharray:1;stroke-dashoffset:1;opacity:0;animation:ink 300ms cubic-bezier(.42,0,.22,1) both}
.wordmark .p1{animation-delay:880ms}.wordmark .p2{animation-delay:950ms}.wordmark .p3{animation-delay:1020ms}.wordmark .p4{animation-delay:1090ms}
.icon{display:block;width:64px;height:64px;object-fit:contain;flex:none;opacity:0;transform:scale(.9);
animation:pop 340ms cubic-bezier(.22,1.14,.36,1) 1320ms both}
.status{display:flex;flex-direction:column;align-items:center;text-align:center;max-width:420px;
opacity:0;transform:translateY(8px);animation:rise 420ms cubic-bezier(.22,1,.36,1) 1500ms both}
.badge{width:48px;height:48px;margin-bottom:16px}
.badge svg{display:block;width:100%;height:100%;overflow:visible}
.badge .ring{fill:none;stroke:var(--tone);stroke-width:2;opacity:.25}
.badge .mark{fill:none;stroke:var(--tone);stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round;
stroke-dasharray:1;stroke-dashoffset:1;animation:ink 360ms cubic-bezier(.42,0,.22,1) 1720ms both}
.badge .dot{fill:var(--tone);opacity:0;animation:fade 200ms ease-out 1720ms both}
.success{--tone:var(--accent)}.error{--tone:var(--danger)}.info{--tone:var(--muted)}
h1{margin:0;font-size:18px;font-weight:600;letter-spacing:.01em}
.detail{margin:8px 0 0;font-size:14px;line-height:1.65;color:var(--muted)}
.hint{margin:22px 0 0;padding:6px 12px;border:1px solid var(--border);border-radius:999px;font-size:12px;color:var(--muted)}
@keyframes wipe{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@keyframes fade{from{opacity:0}to{opacity:1}}
@keyframes ink{0%{stroke-dashoffset:1;opacity:0}.6%{opacity:1}100%{stroke-dashoffset:0;opacity:1}}
@keyframes pop{from{opacity:0;transform:scale(.9)}to{opacity:1;transform:scale(1)}}
@keyframes rise{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
@media (max-width:520px){.brand{gap:14px}.welcome{width:128px;height:30px}.wordmark{width:62px;height:25px}.icon{width:44px;height:44px}}
@media (prefers-reduced-motion:reduce){
.welcome-ink,.badge .dot{animation:none;opacity:1}.welcome .wipe{animation:none;transform:none}
.wordmark .stroke,.badge .mark{animation:none;stroke-dashoffset:0;opacity:1}
.icon,.status{animation:none;opacity:1;transform:none}}
"#;

const GLYPH_CHECK: &str = "<svg viewBox=\"0 0 48 48\"><circle class=\"ring\" cx=\"24\" cy=\"24\" r=\"22\"/>\
<path class=\"mark\" pathLength=\"1\" d=\"M15 24.5l6.2 6.2L33.5 18\"/></svg>";
const GLYPH_ALERT: &str = "<svg viewBox=\"0 0 48 48\"><circle class=\"ring\" cx=\"24\" cy=\"24\" r=\"22\"/>\
<path class=\"mark\" pathLength=\"1\" d=\"M24 14v13\"/><circle class=\"dot\" cx=\"24\" cy=\"33.5\" r=\"1.9\"/></svg>";
const GLYPH_DOT: &str = "<svg viewBox=\"0 0 48 48\"><circle class=\"ring\" cx=\"24\" cy=\"24\" r=\"22\"/>\
<circle class=\"dot\" cx=\"24\" cy=\"24\" r=\"4\"/></svg>";

/// Jolu 艺术字：与 `frontend/startup.html` 的手绘中心线同一套路径，四笔依次写出。
const WORDMARK_SVG: &str = "<svg class=\"wordmark\" viewBox=\"0 0 67 27\" fill=\"none\">\
<defs><linearGradient id=\"wordmark-gradient\" gradientUnits=\"userSpaceOnUse\" x1=\"0\" y1=\"0\" x2=\"67\" y2=\"0\">\
<stop offset=\"0\" stop-color=\"var(--grad-c)\"/><stop offset=\"1\" stop-color=\"var(--grad-d)\"/></linearGradient></defs>\
<path class=\"stroke p1\" pathLength=\"1\" d=\"M4 4h11v12c0 9-12 9-12 1\"/>\
<path class=\"stroke p2\" pathLength=\"1\" d=\"M29 10c-9 0-11 13-3 13 9 0 12-13 3-13z\"/>\
<path class=\"stroke p3\" pathLength=\"1\" d=\"M44 3l-4 15q-1 6 5 4\"/>\
<path class=\"stroke p4\" pathLength=\"1\" d=\"M51 11l-2 7q-1 6 5 5 5-1 7-12m0 0l-2 10q0 3 4 1\"/></svg>";

/// welcome：Kalam 700（SIL OFL，许可证见 `frontend/public/fonts/Kalam-LICENSE.txt`）字形轮廓，
/// 与 `frontend/startup.html` 同一条路径，用遮罩从左往右擦除揭示。
const WELCOME_SVG: &str = concat!(
    "<svg class=\"welcome\" viewBox=\"28 -820 3685 845\"><defs>",
    "<linearGradient id=\"welcome-gradient\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"0\">",
    "<stop offset=\"0\" stop-color=\"var(--grad-a)\"/><stop offset=\".5\" stop-color=\"var(--grad-b)\"/>",
    "<stop offset=\"1\" stop-color=\"var(--grad-c)\"/></linearGradient>",
    "<clipPath id=\"welcome-wipe\"><rect class=\"wipe\" x=\"28\" y=\"-820\" width=\"3685\" height=\"845\"/></clipPath>",
    "</defs><path class=\"welcome-ink\" clip-path=\"url(#welcome-wipe)\" d=\"",
    "M625.5 -528.0Q653.0 -528.0 686.5 -509.0Q720.0 -490.0 720.0 -469.0Q720.0 -448.0 686.0 -327.0Q652.0 -206.0 579.5 -109.5Q507.0 -13.0 472.0 -13.0L472.0 -13.0Q458.0 -13.0 430.0 -33.0Q402.0 -53.0 390.0 -78.0L390.0 -78.0Q369.0 -119.0 369.0 -318.0L369.0 -318.0Q326.0 -178.0 271.0 -95.5Q216.0 -13.0 182.0 -13.0L182.0 -13.0Q167.0 -13.0 138.5 -33.0Q110.0 -53.0 102.0 -73.0L102.0 -73.0Q80.0 -127.0 60.0 -279.0Q40.0 -431.0 40.0 -487.0L40.0 -487.0Q40.0 -528.0 68.0 -528.0L68.0 -528.0Q106.0 -528.0 146.0 -482.0Q186.0 -436.0 186.0 -410.0L186.0 -410.0Q186.0 -265.0 189.0 -179.0L189.0 -179.0Q229.0 -240.0 261.5 -331.0Q294.0 -422.0 314.0 -475.0Q334.0 -528.0 356.0 -528.0L356.0 -528.0Q400.0 -528.0 443.0 -485.5Q486.0 -443.0 486.0 -399.0L486.0 -399.0Q486.0 -379.0 479.5 -316.0Q473.0 -253.0 473.0 -221.0Q473.0 -189.0 477.0 -168.0L477.0 -168.0Q510.0 -201.0 534.5 -265.0Q559.0 -329.0 570.0 -386.0L570.0 -386.0Q598.0 -528.0 625.5 -528.0",
    "M1183.0 -341.0Q1183.0 -292.0 1116.5 -253.0Q1050.0 -214.0 980.0 -214.0Q910.0 -214.0 865.0 -224.0L865.0 -224.0Q856.0 -197.0 856.0 -170.0Q856.0 -143.0 865.0 -131.5Q874.0 -120.0 910.0 -120.0L910.0 -120.0Q985.0 -120.0 1038.5 -134.0Q1092.0 -148.0 1094.0 -148.0L1094.0 -148.0Q1135.0 -148.0 1135.0 -121.0L1135.0 -121.0Q1135.0 -82.0 1070.5 -47.0Q1006.0 -12.0 921.5 -12.0Q837.0 -12.0 786.0 -65.0Q735.0 -118.0 735.0 -190.5Q735.0 -263.0 777.5 -342.0Q820.0 -421.0 884.0 -474.5Q948.0 -528.0 1011.5 -528.0Q1075.0 -528.0 1129.0 -465.5Q1183.0 -403.0 1183.0 -341.0L1183.0 -341.0M1067.0 -357.0Q1067.0 -367.0 1046.0 -386.0Q1025.0 -405.0 1006.5 -405.0Q988.0 -405.0 959.0 -378.5Q930.0 -352.0 904.0 -310.0L904.0 -310.0Q913.0 -309.0 930.0 -309.0L930.0 -309.0Q1067.0 -309.0 1067.0 -357.0L1067.0 -357.0",
    "M1364.0 -808.0Q1388.0 -808.0 1426.0 -764.0Q1464.0 -720.0 1464.0 -680.0Q1464.0 -640.0 1452.0 -537.5Q1440.0 -435.0 1427.0 -374.0L1427.0 -374.0Q1344.0 -12.0 1311.0 -12.0L1311.0 -12.0Q1289.0 -12.0 1256.5 -47.5Q1224.0 -83.0 1224.0 -106.0L1224.0 -106.0Q1224.0 -108.0 1251.0 -210.0Q1278.0 -312.0 1305.5 -472.5Q1333.0 -633.0 1333.0 -779.0L1333.0 -779.0Q1333.0 -808.0 1364.0 -808.0L1364.0 -808.0",
    "M1489.0 -169.0L1489.0 -169.0Q1489.0 -239.0 1533.0 -323.0Q1577.0 -407.0 1648.5 -467.0Q1720.0 -527.0 1789.0 -527.0L1789.0 -527.0Q1824.0 -527.0 1861.0 -481.5Q1898.0 -436.0 1898.0 -400.0L1898.0 -400.0Q1898.0 -374.0 1874.0 -374.0L1874.0 -374.0Q1862.0 -374.0 1841.0 -385.0Q1820.0 -396.0 1798.0 -396.0Q1776.0 -396.0 1735.5 -358.5Q1695.0 -321.0 1663.5 -268.5Q1632.0 -216.0 1632.0 -186.0Q1632.0 -156.0 1643.5 -147.0Q1655.0 -138.0 1699.5 -138.0Q1744.0 -138.0 1780.5 -146.0Q1817.0 -154.0 1834.5 -162.5Q1852.0 -171.0 1866.0 -171.0L1866.0 -171.0Q1894.0 -171.0 1894.0 -147.0L1894.0 -147.0Q1894.0 -103.0 1817.0 -57.5Q1740.0 -12.0 1663.0 -12.0L1663.0 -12.0Q1614.0 -12.0 1551.5 -66.5Q1489.0 -121.0 1489.0 -169.0",
    "M2119.0 -114.0Q2173.0 -138.0 2213.0 -211.0Q2253.0 -284.0 2253.0 -348.0Q2253.0 -412.0 2235.0 -436.0L2235.0 -436.0Q2192.0 -411.0 2149.5 -331.0Q2107.0 -251.0 2107.0 -190.5Q2107.0 -130.0 2119.0 -114.0L2119.0 -114.0M1973.0 -180.0Q1973.0 -305.0 2050.5 -417.0Q2128.0 -529.0 2204.0 -529.0Q2280.0 -529.0 2332.0 -475.5Q2384.0 -422.0 2384.0 -346.5Q2384.0 -271.0 2348.0 -193.0Q2312.0 -115.0 2247.0 -63.5Q2182.0 -12.0 2108.0 -12.0L2108.0 -12.0Q2053.0 -12.0 2013.0 -61.0Q1973.0 -110.0 1973.0 -180.0L1973.0 -180.0",
    "M3107.0 -528.0L3107.0 -528.0Q3146.0 -528.0 3172.0 -476.0Q3198.0 -424.0 3198.0 -381.0Q3198.0 -338.0 3181.5 -253.5Q3165.0 -169.0 3129.5 -90.5Q3094.0 -12.0 3053.0 -12.0L3053.0 -12.0Q3020.0 -12.0 3020.0 -57.0Q3020.0 -102.0 3046.0 -204.0Q3072.0 -306.0 3072.0 -338.0Q3072.0 -370.0 3062.0 -370.0L3062.0 -370.0Q3041.0 -370.0 3012.0 -324.0Q2983.0 -278.0 2942.5 -201.0Q2902.0 -124.0 2892.0 -102.0Q2882.0 -80.0 2875.5 -67.0Q2869.0 -54.0 2861.0 -40.0L2861.0 -40.0Q2829.0 13.0 2776.0 -40.0L2776.0 -40.0Q2749.0 -67.0 2749.0 -89.0L2749.0 -89.0Q2749.0 -93.0 2765.5 -165.5Q2782.0 -238.0 2782.0 -331.0L2782.0 -331.0Q2782.0 -370.0 2773.0 -370.0L2773.0 -370.0Q2761.0 -370.0 2745.0 -346.0Q2729.0 -322.0 2696.0 -259.0Q2663.0 -196.0 2639.0 -155.0L2639.0 -155.0Q2555.0 -12.0 2511.0 -12.0L2511.0 -12.0Q2489.0 -12.0 2456.5 -49.0Q2424.0 -86.0 2424.0 -105.5Q2424.0 -125.0 2446.5 -199.5Q2469.0 -274.0 2475.5 -358.0Q2482.0 -442.0 2487.5 -489.0Q2493.0 -536.0 2511.0 -536.0L2511.0 -536.0Q2549.0 -536.0 2584.5 -504.5Q2620.0 -473.0 2620.0 -447.0L2620.0 -447.0Q2620.0 -388.0 2577.0 -241.0L2577.0 -241.0Q2647.0 -408.0 2695.0 -467.0L2695.0 -467.0Q2746.0 -528.0 2793.0 -528.0L2793.0 -528.0Q2819.0 -528.0 2857.5 -480.0Q2896.0 -432.0 2896.0 -390.5Q2896.0 -349.0 2895.0 -318.0L2895.0 -318.0Q2926.0 -396.0 2989.0 -462.0Q3052.0 -528.0 3107.0 -528.0",
    "M3701.0 -341.0Q3701.0 -292.0 3634.5 -253.0Q3568.0 -214.0 3498.0 -214.0Q3428.0 -214.0 3383.0 -224.0L3383.0 -224.0Q3374.0 -197.0 3374.0 -170.0Q3374.0 -143.0 3383.0 -131.5Q3392.0 -120.0 3428.0 -120.0L3428.0 -120.0Q3503.0 -120.0 3556.5 -134.0Q3610.0 -148.0 3612.0 -148.0L3612.0 -148.0Q3653.0 -148.0 3653.0 -121.0L3653.0 -121.0Q3653.0 -82.0 3588.5 -47.0Q3524.0 -12.0 3439.5 -12.0Q3355.0 -12.0 3304.0 -65.0Q3253.0 -118.0 3253.0 -190.5Q3253.0 -263.0 3295.5 -342.0Q3338.0 -421.0 3402.0 -474.5Q3466.0 -528.0 3529.5 -528.0Q3593.0 -528.0 3647.0 -465.5Q3701.0 -403.0 3701.0 -341.0L3701.0 -341.0M3585.0 -357.0Q3585.0 -367.0 3564.0 -386.0Q3543.0 -405.0 3524.5 -405.0Q3506.0 -405.0 3477.0 -378.5Q3448.0 -352.0 3422.0 -310.0L3422.0 -310.0Q3431.0 -309.0 3448.0 -309.0L3448.0 -309.0Q3585.0 -309.0 3585.0 -357.0L3585.0 -357.0",
    "\"/></svg>"
);

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn page_escapes_text_and_stays_self_contained() {
        let page = render(Tone::Error, "<b>坏</b>", "a & \"b\"");
        assert!(page.contains("&lt;b&gt;坏&lt;/b&gt;"));
        assert!(page.contains("a &amp; &quot;b&quot;"));
        assert!(!page.contains("<script"));
        assert!(!page.contains("http://") && !page.contains("https://"));
        assert!(page.contains("data:image/png;base64,"));
        assert!(page.contains("class=\"status error\""));
    }

    /// 手动预览：`JOLU_CALLBACK_PREVIEW_DIR=<目录> cargo test callback_page -- --ignored`
    #[test]
    #[ignore]
    fn export_preview_pages() {
        let Ok(dir) = std::env::var("JOLU_CALLBACK_PREVIEW_DIR") else { return };
        let pages = [
            ("success", render(Tone::Success, "已收到 Trae 授权", "Jolu 正在核实账号，请返回 Jolu 查看验证结果。")),
            ("error", render(Tone::Error, "Croli 授权未完成", "请返回 Jolu 查看原因或重试。")),
            ("info", render(Tone::Info, "忽略非回调请求", "等待 Croli 授权回调。")),
        ];
        for (name, html) in pages {
            std::fs::write(std::path::Path::new(&dir).join(format!("{name}.html")), html).unwrap();
        }
    }
}
