#!/usr/bin/env node
/**
 * Croli / 网关转发模型验真脚本（零外部依赖，直连本机 Jolu 模型路由）。
 *
 * 用法：
 *   node scripts/dev/probe-croli-model.mjs
 *   node scripts/dev/probe-croli-model.mjs --models croli/claude-opus-5.5,croli/DeepSeek-V4.1-Flash
 *   node scripts/dev/probe-croli-model.mjs --port 12731 --key jolu-probe
 */

const args = process.argv.slice(2)
function argOf(name, fallback) {
  const idx = args.indexOf(name)
  return idx >= 0 && args[idx + 1] ? args[idx + 1] : fallback
}

const port = argOf("--port", process.env.JOLU_GATEWAY_PORT || "12731")
const base = (argOf("--base", process.env.JOLU_GATEWAY_URL || `http://127.0.0.1:${port}`)).replace(/\/+$/, "")
const apiKey = argOf("--key", process.env.JOLU_GATEWAY_KEY || "jolu-probe")
const modelsArg = argOf("--models", "")
const timeoutMs = Number(argOf("--timeout", "120000"))

const commonHeaders = {
  "Content-Type": "application/json",
  Authorization: `Bearer ${apiKey}`,
}

function fmtMs(ms) {
  return ms == null ? "—" : ms >= 1000 ? `${(ms / 1000).toFixed(2)}s` : `${Math.round(ms)}ms`
}

function interestingHeaders(headers) {
  const picked = {}
  for (const [k, v] of headers.entries()) {
    const low = k.toLowerCase()
    if (
      low === "x-jolu-gateway"
      || low.startsWith("x-ratelimit")
      || low.startsWith("x-request")
      || low.startsWith("x-openrouter")
      || low === "server"
      || low === "via"
      || low === "x-upstream-model"
    ) {
      picked[low] = v
    }
  }
  return picked
}

async function fetchJson(url, init = {}) {
  const t0 = performance.now()
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) })
  const text = await res.text()
  const elapsedMs = performance.now() - t0
  let json = null
  try { json = JSON.parse(text) } catch {}
  return { status: res.status, headers: res.headers, text, json, elapsedMs }
}

async function fetchStream(url, body) {
  const t0 = performance.now()
  const res = await fetch(url, {
    method: "POST",
    headers: commonHeaders,
    body: JSON.stringify({ ...body, stream: true }),
    signal: AbortSignal.timeout(timeoutMs),
  })
  const headers = interestingHeaders(res.headers)
  if (!res.ok || !res.body) {
    const text = await res.text().catch(() => "")
    return { status: res.status, headers, error: text.slice(0, 300), elapsedMs: performance.now() - t0 }
  }
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buf = ""
  let ttftMs = null
  let content = ""
  let reasoning = ""
  let echoedModel = null
  let responseId = null
  let usage = null
  let sawDone = false
  let chunks = 0

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buf += decoder.decode(value, { stream: true })
    const lines = buf.split(/\r?\n/)
    buf = lines.pop() ?? ""
    for (const raw of lines) {
      const line = raw.trim()
      if (!line.startsWith("data:")) continue
      const payload = line.slice(5).trim()
      if (payload === "[DONE]") { sawDone = true; continue }
      let frame
      try { frame = JSON.parse(payload) } catch { continue }
      chunks++
      if (!responseId && frame.id) responseId = frame.id
      if (!echoedModel && frame.model) echoedModel = frame.model
      if (frame.usage) usage = frame.usage
      const delta = frame.choices?.[0]?.delta
      if (delta) {
        const piece = delta.content || ""
        const rPiece = delta.reasoning_content || delta.reasoning || ""
        if ((piece || rPiece) && ttftMs === null) ttftMs = performance.now() - t0
        content += piece
        reasoning += rPiece
      }
    }
  }
  return {
    status: res.status,
    headers,
    ttftMs,
    elapsedMs: performance.now() - t0,
    responseId,
    echoedModel,
    usage,
    sawDone,
    chunks,
    content,
    reasoning,
  }
}

async function discoverModels() {
  const res = await fetchJson(`${base}/v1/models`, {
    method: "GET",
    headers: { Authorization: `Bearer ${apiKey}` },
  })
  if (res.status !== 200 || !Array.isArray(res.json?.data)) {
    throw new Error(`拉取 /v1/models 失败（HTTP ${res.status}）：${res.text.slice(0, 200)}`)
  }
  return res.json.data.map((m) => m.id).filter(Boolean)
}

/** 探针 1：协议与流式回显 */
async function probeProtocol(model) {
  const nonStream = await fetchJson(`${base}/v1/chat/completions`, {
    method: "POST",
    headers: commonHeaders,
    body: JSON.stringify({
      model,
      stream: false,
      max_tokens: 64,
      temperature: 0,
      messages: [{ role: "user", content: "Reply with exact string: PONG_CHECK" }],
    }),
  })
  const stream = await fetchStream(`${base}/v1/chat/completions`, {
    model,
    max_tokens: 64,
    temperature: 0,
    messages: [{ role: "user", content: "Reply with exact string: STREAM_OK" }],
  })
  return {
    ok: nonStream.status === 200 && stream.status === 200,
    nonStreamStatus: nonStream.status,
    streamStatus: stream.status,
    headers: interestingHeaders(nonStream.headers),
    responseId: nonStream.json?.id ?? stream.responseId ?? "—",
    echoedModel: nonStream.json?.model ?? stream.echoedModel ?? "—",
    nonStreamMs: nonStream.elapsedMs,
    ttftMs: stream.ttftMs,
    streamMs: stream.elapsedMs,
    sawDone: stream.sawDone,
    usage: nonStream.json?.usage ?? stream.usage ?? null,
    error: nonStream.status !== 200 ? nonStream.text.slice(0, 200) : stream.error || null,
  }
}

/** 探针 2：每次随机生成防背题的状态机 + 严格 JSON 约束题 */
async function probeDynamicLogic(model) {
  const a = 17 + Math.floor(Math.random() * 20)
  const b = 9 + Math.floor(Math.random() * 15)
  const c = 3 + Math.floor(Math.random() * 7)
  // 真实状态机演算：
  // 初始 x=a, y=b; Step1: x = x + y*2; Step2: y = x - c; Step3: swap(x, y); Step4: x = x * c - y
  let x = a
  let y = b
  x = x + y * 2
  y = x - c
  ;[x, y] = [y, x]
  x = x * c - y
  const expectedSum = x + y
  const tag = `CHK_${a}_${b}_${c}`

  const prompt = [
    "严格执行以下 4 步状态更新（全部使用整数运算）：",
    `初始：x = ${a}, y = ${b}`,
    `步骤 1：x = x + y * 2`,
    `步骤 2：y = x - ${c}`,
    "步骤 3：交换 x 和 y 的值",
    `步骤 4：x = x * ${c} - y`,
    "",
    `仅输出一个合法 JSON 对象（禁止任何 Markdown 代码块或多余解释），字段严格为：`,
    `{"x": <最终x>, "y": <最终y>, "sum": <x+y>, "tag": "${tag}"}`,
  ].join("\n")

  const res = await fetchJson(`${base}/v1/chat/completions`, {
    method: "POST",
    headers: commonHeaders,
    body: JSON.stringify({
      model,
      stream: false,
      temperature: 0,
      max_tokens: 256,
      messages: [{ role: "user", content: prompt }],
    }),
  })
  const raw = res.json?.choices?.[0]?.message?.content?.trim() ?? ""
  const cleanJson = !raw.includes("```")
  let parsed = null
  try {
    const stripped = raw.replace(/^```(?:json)?\s*/i, "").replace(/```$/i, "").trim()
    parsed = JSON.parse(stripped)
  } catch {}
  const exact = parsed && parsed.x === x && parsed.y === y && parsed.sum === expectedSum && parsed.tag === tag
  return {
    pass: Boolean(exact && cleanJson),
    mathOk: Boolean(exact),
    strictFormat: cleanJson,
    expected: { x, y, sum: expectedSum, tag },
    got: parsed ?? raw.slice(0, 140),
    elapsedMs: res.elapsedMs,
  }
}

/** 探针 3：并行 Tool Calling + 嵌套 Schema 参数校验 */
async function probeToolCalling(model) {
  const tools = [
    {
      type: "function",
      function: {
        name: "read_slice",
        description: "读取代码文件的指定行范围",
        parameters: {
          type: "object",
          required: ["file", "include_blame"],
          properties: {
            file: {
              type: "object",
              required: ["path", "line_range"],
              properties: {
                path: { type: "string" },
                line_range: {
                  type: "object",
                  required: ["start", "end"],
                  properties: {
                    start: { type: "integer" },
                    end: { type: "integer" },
                  },
                },
              },
            },
            include_blame: { type: "boolean" },
          },
        },
      },
    },
    {
      type: "function",
      function: {
        name: "search_symbol",
        description: "在指定区域搜索符号定义",
        parameters: {
          type: "object",
          required: ["symbol", "scope"],
          properties: {
            symbol: { type: "string" },
            scope: { type: "string", enum: ["backend", "frontend"] },
          },
        },
      },
    },
  ]

  const res = await fetchJson(`${base}/v1/chat/completions`, {
    method: "POST",
    headers: commonHeaders,
    body: JSON.stringify({
      model,
      stream: false,
      temperature: 0,
      max_tokens: 512,
      tools,
      tool_choice: "auto",
      messages: [
        {
          role: "user",
          content:
            "请在同一轮同时完成两件事：1) 读取 backend/src/gateway/mask/mod.rs 的第 40 到 85 行，需要 blame 信息；2) 在 backend 范围搜索符号 MaskConfig。不要文字解释，直接调用工具。",
        },
      ],
    }),
  })

  const msg = res.json?.choices?.[0]?.message
  const calls = Array.isArray(msg?.tool_calls) ? msg.tool_calls : []
  let readOk = false
  let searchOk = false
  const parsedArgs = []

  for (const call of calls) {
    const name = call?.function?.name
    let a = null
    try { a = JSON.parse(call?.function?.arguments || "{}") } catch {}
    parsedArgs.push({ name, args: a })
    if (
      name === "read_slice"
      && a?.file?.path === "backend/src/gateway/mask/mod.rs"
      && a?.file?.line_range?.start === 40
      && a?.file?.line_range?.end === 85
      && a?.include_blame === true
    ) {
      readOk = true
    }
    if (name === "search_symbol" && a?.symbol === "MaskConfig" && a?.scope === "backend") {
      searchOk = true
    }
  }

  return {
    pass: readOk && searchOk,
    callCount: calls.length,
    readOk,
    searchOk,
    parsedArgs,
    elapsedMs: res.elapsedMs,
  }
}

/** 探针 4：Rust 隐蔽双 Bug 盲审 + low/high 思考档对比 */
async function probeCodeAuditAndReasoning(model) {
  const snippet = [
    "pub fn redact_preview(input: &str, max_bytes: usize) -> String {",
    "    if input.len() <= max_bytes {",
    "        return input.to_string();",
    "    }",
    "    format!(\"{}…\", &input[..max_bytes])",
    "}",
    "",
    "pub async fn update_cache(map: &std::sync::Mutex<std::collections::HashMap<String, String>>, key: String) {",
    "    let mut guard = map.lock().unwrap();",
    "    let fresh = fetch_remote(&key).await;",
    "    guard.insert(key, fresh);",
    "}",
  ].join("\n")

  const prompt = `下面是一段 Rust 代码，请找出其中所有真实的运行时或异步隐患（每条一句话，指出行/变量与根因）：\n\n\`\`\`rust\n${snippet}\n\`\`\``

  const runEffort = async (effort) => {
    const res = await fetchJson(`${base}/v1/chat/completions`, {
      method: "POST",
      headers: commonHeaders,
      body: JSON.stringify({
        model,
        stream: false,
        reasoning_effort: effort,
        max_tokens: 1500,
        messages: [{ role: "user", content: prompt }],
      }),
    })
    const msg = res.json?.choices?.[0]?.message ?? {}
    const text = String(msg.content || "")
    const reasoning = String(msg.reasoning_content || msg.reasoning || "")
    const combined = `${text}\n${reasoning}`.toLowerCase()
    const caughtUtf8 = /utf-?8|char_boundary|字符边界|多字节|切片.*panic|panic.*边界/.test(combined)
    const caughtMutexAwait = /std::sync::mutex|跨\s*\.?await|await.*锁|死锁|!send|send/.test(combined)
    return {
      status: res.status,
      error: res.status !== 200 ? res.text.slice(0, 160) : null,
      elapsedMs: res.elapsedMs,
      completionTokens: res.json?.usage?.completion_tokens ?? null,
      reasoningLen: reasoning.length,
      caughtUtf8,
      caughtMutexAwait,
      bothBugs: caughtUtf8 && caughtMutexAwait,
      excerpt: text.replace(/\s+/g, " ").slice(0, 180),
    }
  }

  const low = await runEffort("low")
  const high = await runEffort("high")
  return { low, high }
}

async function runForModel(model) {
  console.log(`\n══════════════════════════════════════════════════════════════`)
  console.log(`测试模型：${model}`)
  console.log(`══════════════════════════════════════════════════════════════`)

  const p1 = await probeProtocol(model)
  console.log(`[1] 协议与回显：HTTP ${p1.nonStreamStatus} / SSE ${p1.streamStatus}`)
  console.log(`    上游回显 model : ${p1.echoedModel}`)
  console.log(`    响应 id        : ${p1.responseId}`)
  console.log(`    关键响应头     : ${JSON.stringify(p1.headers)}`)
  console.log(`    耗时           : 非流 ${fmtMs(p1.nonStreamMs)} | 流式首字 ${fmtMs(p1.ttftMs)} / 总 ${fmtMs(p1.streamMs)} | [DONE]=${p1.sawDone}`)
  console.log(`    usage          : ${p1.usage ? JSON.stringify(p1.usage) : "未返回"}`)
  if (!p1.ok) {
    console.log(`    错误详情       : ${p1.error}`)
    return { model, ok: false, echoedModel: p1.echoedModel, logic: "ERR", tools: "ERR", bugs: "ERR", ttft: fmtMs(p1.ttftMs) }
  }

  const p2 = await probeDynamicLogic(model)
  console.log(`[2] 随机状态机 + 严格 JSON：${p2.pass ? "通过" : "未通过"}（算术=${p2.mathOk}，无代码块=${p2.strictFormat}，${fmtMs(p2.elapsedMs)}）`)
  if (!p2.pass) console.log(`    期望=${JSON.stringify(p2.expected)} 实际=${JSON.stringify(p2.got)}`)

  const p3 = await probeToolCalling(model)
  console.log(`[3] 并行 Tool Calling + 嵌套 Schema：${p3.pass ? "通过" : "未通过"}（调用数=${p3.callCount}，read_slice=${p3.readOk}，search_symbol=${p3.searchOk}，${fmtMs(p3.elapsedMs)}）`)
  if (!p3.pass) console.log(`    实际参数=${JSON.stringify(p3.parsedArgs)}`)

  const p4 = await probeCodeAuditAndReasoning(model)
  console.log(`[4] Rust 双 Bug 盲审 + 思考档对比：`)
  console.log(`    low  档：HTTP ${p4.low.status} | 双Bug=${p4.low.bothBugs} (UTF8=${p4.low.caughtUtf8}, Mutex+await=${p4.low.caughtMutexAwait}) | 耗时=${fmtMs(p4.low.elapsedMs)} | out_tok=${p4.low.completionTokens ?? "—"} | reasoning字数=${p4.low.reasoningLen}${p4.low.error ? ` | err=${p4.low.error}` : ""}`)
  console.log(`    high 档：HTTP ${p4.high.status} | 双Bug=${p4.high.bothBugs} (UTF8=${p4.high.caughtUtf8}, Mutex+await=${p4.high.caughtMutexAwait}) | 耗时=${fmtMs(p4.high.elapsedMs)} | out_tok=${p4.high.completionTokens ?? "—"} | reasoning字数=${p4.high.reasoningLen}${p4.high.error ? ` | err=${p4.high.error}` : ""}`)
  console.log(`    摘要   ：${p4.high.excerpt}`)

  return {
    model,
    ok: true,
    echoedModel: p1.echoedModel,
    ttft: fmtMs(p1.ttftMs),
    logic: p2.pass ? "PASS" : p2.mathOk ? "FORMAT" : "FAIL",
    tools: p3.pass ? "PASS" : `FAIL(${p3.callCount})`,
    bugs: p4.high.status !== 200 ? `HTTP ${p4.high.status}` : (p4.high.bothBugs ? "2/2" : (p4.high.caughtUtf8 || p4.high.caughtMutexAwait ? "1/2" : "0/2")),
    reasoningDiff: `${p4.low.completionTokens ?? "?"}→${p4.high.completionTokens ?? "?"}`,
  }
}

async function main() {
  console.log(`目标网关：${base}`)
  const liveModels = await discoverModels()
  const croliModels = liveModels.filter((id) => id.toLowerCase().includes("croli"))
  console.log(`模型池总计 ${liveModels.length} 个模型；其中 Croli 相关 ${croliModels.length} 个：`)
  if (croliModels.length) {
    for (const id of croliModels) console.log(`  - ${id}`)
  } else {
    console.log("  （未发现 croli 模型，请先确认已在供应商卡片开启「参与模型池」并启动模型路由）")
  }

  let targets = modelsArg
    ? modelsArg.split(",").map((s) => s.trim()).filter(Boolean)
    : []

  if (targets.length === 0) {
    const opus = croliModels.find((id) => /opus/i.test(id))
    const peer = croliModels.find((id) => id !== opus && /deepseek|gpt|sonnet/i.test(id))
    if (opus) targets.push(opus)
    if (peer) targets.push(peer)
    if (targets.length === 0) targets = ["croli/claude-opus-5.5"]
  }

  const summary = []
  for (const model of targets) {
    summary.push(await runForModel(model))
  }

  console.log("\n══════════════════════════ 对比汇总 ══════════════════════════")
  console.table(summary)
}

main().catch((err) => {
  console.error("探针执行失败：", err?.message || err)
  process.exit(1)
})
