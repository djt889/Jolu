import test from "node:test"
import assert from "node:assert/strict"
import path from "node:path"
import { resolveDevExePath, selectMatchingPids } from "./tauri.mjs"

test("resolveDevExePath 默认指向 backend/target/<profile>/jolu.exe 并尊重 CARGO_TARGET_DIR", () => {
  const root = path.resolve("D:\\develop\\Jolu")
  assert.equal(resolveDevExePath(root, "debug", {}), path.resolve(root, "backend", "target", "debug", "jolu.exe"))
  assert.equal(resolveDevExePath(root, "release", {}), path.resolve(root, "backend", "target", "release", "jolu.exe"))
  assert.equal(
    resolveDevExePath(root, "debug", { CARGO_TARGET_DIR: "D:\\cargo-cache" }),
    path.resolve("D:\\cargo-cache", "debug", "jolu.exe"),
  )
})

test("selectMatchingPids 仅匹配本仓库开发版路径，忽略已安装版与其他目录", () => {
  const target = "D:\\develop\\Jolu\\backend\\target\\debug\\jolu.exe"
  const rows = [
    { ProcessId: 101, ExecutablePath: "d:\\develop\\jolu\\backend\\target\\debug\\jolu.exe" },
    { ProcessId: 202, ExecutablePath: "C:\\Users\\demo\\AppData\\Local\\Jolu\\jolu.exe" },
    { ProcessId: 303, ExecutablePath: "D:\\other\\Jolu\\backend\\target\\debug\\jolu.exe" },
    { ProcessId: 404, ExecutablePath: null },
    { ProcessId: 505, ExecutablePath: "D:/develop/Jolu/backend/target/debug/jolu.exe" },
  ]
  assert.deepEqual(selectMatchingPids(rows, target, 999), [101, 505])
  assert.deepEqual(selectMatchingPids({ ProcessId: 606, ExecutablePath: target }, target, 999), [606])
  assert.deepEqual(selectMatchingPids({ ProcessId: 999, ExecutablePath: target }, target, 999), [])
})
