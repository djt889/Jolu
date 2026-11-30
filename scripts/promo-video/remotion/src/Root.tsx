import type React from "react"
import { Composition, Folder } from "remotion"
import { JoluPromoVideo } from "./JoluPromoVideo"
import { SCENE_TIMELINE, TOTAL_FRAMES, VIDEO_FPS, VIDEO_HEIGHT, VIDEO_WIDTH } from "./generated/voiceManifest"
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

const SCENE_COMPONENTS = {
  S01: Scene01Pain,
  S02: Scene02Brand,
  S03: Scene03IslandPulse,
  S04: Scene04BotTheater,
  S05: Scene05GatewayWiring,
  S06: Scene06PoolRouting,
  S07: Scene07ContextPrivacy,
  S08: Scene08Automation,
  S09: Scene09Ecosystem,
  S10: Scene10Outro,
} as const

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="JoluPromo"
        component={JoluPromoVideo}
        durationInFrames={TOTAL_FRAMES}
        fps={VIDEO_FPS}
        width={VIDEO_WIDTH}
        height={VIDEO_HEIGHT}
        defaultProps={{
          showSubtitles: true,
        }}
      />

      {/* 单幕独立调试目录：在 Remotion Studio 左侧可单独点开任一幕微调 */}
      <Folder name="Scenes">
        {SCENE_TIMELINE.map((scene) => {
          const Comp = SCENE_COMPONENTS[scene.id]
          return (
            <Composition
              key={scene.id}
              id={`Scene-${scene.id}`}
              component={Comp}
              durationInFrames={scene.durationInFrames}
              fps={VIDEO_FPS}
              width={VIDEO_WIDTH}
              height={VIDEO_HEIGHT}
              defaultProps={{
                durationInFrames: scene.durationInFrames,
              }}
            />
          )
        })}
      </Folder>
    </>
  )
}
