import type React from "react"
import { AbsoluteFill, Audio, Sequence, staticFile } from "remotion"
import { SceneSubtitle, SceneTransitionShell } from "./components/StageChrome"
import { HAS_BGM, HAS_CJK_VF, SCENE_TIMELINE, type SceneTiming } from "./generated/voiceManifest"
import { Scene01Pain } from "./scenes/Scene01Pain"
import { Scene02Brand } from "./scenes/Scene02Brand"
import { Scene03IslandPulse } from "./scenes/Scene03IslandPulse"
import { Scene04BotTheater } from "./scenes/Scene04BotTheater"
import { Scene05GatewayWiring } from "./scenes/Scene05GatewayWiring"
import { Scene06PoolRouting } from "./scenes/Scene06PoolRouting"
import { Scene07ContextPrivacy } from "./scenes/Scene07ContextPrivacy"
import { Scene08Automation } from "./scenes/Scene08Automation"
import { Scene09Ecosystem } from "./scenes/Scene09Ecosystem"
import { Scene10Outro } from "./scenes/Scene10Outro"
import { JN } from "./theme"

function renderSceneVisual(scene: SceneTiming) {
  const props = { durationInFrames: scene.durationInFrames }
  switch (scene.id) {
    case "S01":
      return <Scene01Pain {...props} />
    case "S02":
      return <Scene02Brand {...props} />
    case "S03":
      return <Scene03IslandPulse {...props} />
    case "S04":
      return <Scene04BotTheater {...props} />
    case "S05":
      return <Scene05GatewayWiring {...props} />
    case "S06":
      return <Scene06PoolRouting {...props} />
    case "S07":
      return <Scene07ContextPrivacy {...props} />
    case "S08":
      return <Scene08Automation {...props} />
    case "S09":
      return <Scene09Ecosystem {...props} />
    case "S10":
      return <Scene10Outro {...props} />
  }
}

export const JoluPromoVideo: React.FC<{
  showSubtitles?: boolean
}> = ({ showSubtitles = true }) => {
  const fontCss = `
    @font-face {
      font-family: "Inter";
      src: url("${staticFile("fonts/Inter-Variable.woff2")}") format("woff2");
      font-weight: 100 900;
      font-display: block;
    }
    @font-face {
      font-family: "JetBrains Mono";
      src: url("${staticFile("fonts/JetBrainsMono-Variable.woff2")}") format("woff2");
      font-weight: 100 900;
      font-display: block;
    }
    ${
      HAS_CJK_VF
        ? `@font-face {
      font-family: "Noto Sans SC VF";
      src: url("${staticFile("fonts/NotoSansSC-VF.ttf")}");
      font-weight: 100 900;
      font-display: block;
    }`
        : ""
    }
    * { box-sizing: border-box; }
  `

  return (
    <AbsoluteFill
      style={{
        backgroundColor: JN.stage,
        fontFamily: JN.fontSans,
        color: JN.text,
        WebkitFontSmoothing: "antialiased",
      }}
    >
      <style>{fontCss}</style>

      {/* 垫底无版权轻科技氛围配乐（自动压低到 0.22，给人声留足清晰度） */}
      {HAS_BGM && <Audio src={staticFile("audio/bgm.wav")} volume={0.22} />}

      {/* 10 幕精确序列编排 */}
      {SCENE_TIMELINE.map((scene) => (
        <Sequence
          key={scene.id}
          name={`${scene.id} · ${scene.title}`}
          from={scene.startFrame}
          durationInFrames={scene.durationInFrames}
        >
          <SceneTransitionShell durationInFrames={scene.durationInFrames}>
            {renderSceneVisual(scene)}
            {showSubtitles && (
              <SceneSubtitle
                text={scene.text}
                voiceDelayFrames={scene.voiceDelayFrames}
                voiceFrames={scene.voiceFrames}
                durationInFrames={scene.durationInFrames}
              />
            )}
          </SceneTransitionShell>

          {scene.hasVoiceFile && (
            <Sequence from={scene.voiceDelayFrames} durationInFrames={scene.voiceFrames + 12}>
              <Audio src={staticFile(scene.file)} volume={1} />
            </Sequence>
          )}
        </Sequence>
      ))}
    </AbsoluteFill>
  )
}
