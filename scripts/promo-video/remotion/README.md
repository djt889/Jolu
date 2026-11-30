# Jolu 产品宣传片（Remotion 4 工程）

基于 **Remotion 4 + React 19 + TypeScript** 构建的 Jolu 10 幕产品宣传片工程（`1920×1080 · 60fps · H.264 + AAC`）。

## 常用命令（在仓库根目录执行）

```bash
pnpm --dir scripts/promo-video/remotion install   # 首次安装依赖
pnpm promo:sync                                   # 同步字体、官方图标、十幕人声并生成无版权垫底配乐
pnpm promo:studio                                 # 打开 Remotion Studio 实时预览与单幕调试
pnpm promo:render                                 # 渲染完整成片到 output/promo-video/jolu-promo-remotion.mp4
```

## 目录结构

```text
scripts/promo-video/remotion/
  remotion.config.ts           Remotion 渲染与本地 Chromium/Edge 自动探测配置
  scripts/
    sync-assets.mjs            同步品牌图标、字体、output/promo-video/voice/ 人声并生成 voiceManifest.ts
    synth-bgm.py               合成无版权立体声轻科技垫底配乐与 S01->S02 切场声
  src/
    index.ts                   Remotion registerRoot 入口
    Root.tsx                   注册完整成片 JoluPromo 与 10 个独立调试 Composition（Scene-S01..S10）
    JoluPromoVideo.tsx         主时间轴：十幕序列、分句字幕与人声/配乐混音
    theme.ts                   Jolu R1/R2 深色设计令牌与曲线工具
    components/
      BrandKit.tsx             双环链扣徽标（Join+Loop）、startup.html 同源手写揭示、平台官方标识
      PromoBot.tsx             帧确定性黑曜石胶囊灵动岛、双额度环、16 表情、道具覆盖层与 5 格快捷栏
      StageChrome.tsx          深色极光舞台、章节导览头、同步分句字幕、点击涟漪光标
    scenes/
      Scene01Pain.tsx          S01 · 痛点直击
      Scene02Brand.tsx         S02 · 品牌亮相（welcome -> Jolu 手写揭示）
      Scene03IslandPulse.tsx   S03 · 桌面灵动岛双形态与 8 分身阵列
      Scene04BotTheater.tsx    S04 · 小机器人交互与 4 大真实事件道具小剧场
      Scene05GatewayWiring.tsx S05 · 统一账号池 + 14 工具一键接入 + 跨协议转换
      Scene06PoolRouting.tsx   S06 · 厂商模型池多 Key 轮替 + 智能路由分组（联动顶部灵动岛）
      Scene07ContextPrivacy.tsx S07 · 上下文透明拆解 + 本机内存级隐私脱敏
      Scene08Automation.tsx    S08 · 额度用完自动等待与原会话续跑
      Scene09Ecosystem.tsx     S09 · Skills/MCP 汇聚 + 自动签到盖章 + 本地 SQLite 沉淀
      Scene10Outro.tsx         S10 · 品牌收束与 GitHub CTA
```

## 自定义人声或背景音乐

- **调整人声**：更新 `output/promo-video/voice/S01.mp3..S10.mp3` 与 `manifest.json` 后执行 `pnpm promo:sync`，各幕帧长会自动按最新音频秒数重算。
- **替换配乐**：将自定义配乐覆盖到 `scripts/promo-video/remotion/public/audio/bgm.wav`（或在 `JoluPromoVideo.tsx` 修改音轨路径与 `volume`）。
