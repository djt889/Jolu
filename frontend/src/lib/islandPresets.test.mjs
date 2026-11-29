import test from "node:test"
import assert from "node:assert/strict"
import { DEFAULT_ISLAND_LINKAGE } from "./api.ts"
import {
  CAPSULE_PRESETS,
  capsuleBotAnyEnabled,
  capsuleBotToggleAllPatch,
  capsulePresetLabel,
  capsulePresetPatch,
  detectCapsulePreset,
} from "./islandPresets.ts"

test("默认联动配置命中「灵动默认」预设", () => {
  assert.equal(detectCapsulePreset(DEFAULT_ISLAND_LINKAGE), "default")
  assert.equal(capsulePresetLabel("default"), "灵动默认")
})

test("套用「专注编码」与「极简安静」后可精确识别对应预设", () => {
  const focus = { ...DEFAULT_ISLAND_LINKAGE, ...capsulePresetPatch("focus") }
  assert.equal(detectCapsulePreset(focus), "focus")
  assert.equal(focus.show_route_flow, true)
  assert.equal(focus.props_theater, false)
  assert.equal(capsuleBotAnyEnabled(focus), false)

  const minimal = { ...DEFAULT_ISLAND_LINKAGE, ...capsulePresetPatch("minimal") }
  assert.equal(detectCapsulePreset(minimal), "minimal")
  assert.equal(minimal.show_route_flow, false)
  assert.equal(minimal.automation_bubble, false)
})

test("手动微调单项后识别为「自定义」", () => {
  const custom = { ...DEFAULT_ISLAND_LINKAGE, poke_reaction: false }
  assert.equal(detectCapsulePreset(custom), "custom")
  assert.equal(capsulePresetLabel("custom"), "自定义")
})

test("一键静默与全部开启覆盖全部 4 项 Bot 互动开关", () => {
  const muted = { ...DEFAULT_ISLAND_LINKAGE, ...capsuleBotToggleAllPatch(false) }
  assert.equal(capsuleBotAnyEnabled(muted), false)
  const restored = { ...muted, ...capsuleBotToggleAllPatch(true) }
  assert.equal(capsuleBotAnyEnabled(restored), true)
  assert.equal(CAPSULE_PRESETS.length, 3)
})
