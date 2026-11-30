import ReactEcs, { Label, UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'

const PRELOADER_DURATION_SECONDS = 3.2
const FADE_SECONDS = 0.6
const PREVIEW_IMAGE = 'images/scene-thumbnail.jpg'

export const preloaderState = {
  startedAt: 0,
  elapsed: 0,
  active: false
}

export function startPreloader(): void {
  preloaderState.startedAt = Date.now()
  preloaderState.elapsed = 0
  preloaderState.active = true
}

export function updatePreloader(dt: number): void {
  if (!preloaderState.active) return
  preloaderState.elapsed += dt
  if (preloaderState.elapsed >= PRELOADER_DURATION_SECONDS + FADE_SECONDS) {
    preloaderState.active = false
  }
}

export function preloaderUi(): ReactEcs.JSX.Element | null {
  if (!preloaderState.active) return null

  const elapsed = Date.now() - preloaderState.startedAt
  const progress = Math.min(1, elapsed / (PRELOADER_DURATION_SECONDS * 1000))
  const fadeStart = PRELOADER_DURATION_SECONDS * 1000
  const fade = Math.min(1, Math.max(0, (elapsed - fadeStart) / (FADE_SECONDS * 1000)))
  const alpha = 1 - fade
  const cyan = Color4.create(0.05, 0.88, 1, alpha)
  const white = Color4.create(0.92, 0.97, 1, alpha)
  const dim = Color4.create(0.04, 0.08, 0.12, alpha)
  const panel = Color4.create(0.015, 0.03, 0.055, alpha)

  return (
    <UiEntity
      key="preloader"
      uiTransform={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        positionType: 'absolute',
        position: { top: 0, right: 0, bottom: 0, left: 0 }
      }}
      uiBackground={{ color: panel }}
    >
      <UiEntity
        uiTransform={{
          width: '68%',
          height: '46%',
          minWidth: 420,
          maxWidth: 960,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'flex-end',
          borderRadius: 10,
          overflow: 'hidden'
        }}
        uiBackground={{
          textureMode: 'stretch',
          texture: { src: PREVIEW_IMAGE },
          color: Color4.create(1, 1, 1, alpha)
        }}
      />

      <Label
        value="SPHERE-198X"
        fontSize={34}
        color={cyan}
        uiTransform={{ margin: { top: 22 } }}
      />
      <Label
        value="TURRET RELAY RAID"
        fontSize={14}
        color={white}
        uiTransform={{ margin: { top: 2 } }}
      />
      <Label
        value="INITIALIZING ORBITAL DEFENSE GRID"
        fontSize={10}
        color={Color4.create(0.55, 0.72, 0.82, alpha)}
        uiTransform={{ margin: { top: 10 } }}
      />

      <UiEntity
        uiTransform={{
          width: '46%',
          minWidth: 280,
          maxWidth: 620,
          height: 8,
          margin: { top: 14 },
          borderRadius: 4
        }}
        uiBackground={{ color: dim }}
      >
        <UiEntity
          uiTransform={{
            width: `${Math.round(progress * 100)}%`,
            height: '100%',
            borderRadius: 4
          }}
          uiBackground={{ color: cyan }}
        />
      </UiEntity>

      <Label
        value={`${Math.round(progress * 100)}%`}
        fontSize={9}
        color={cyan}
        uiTransform={{ margin: { top: 5 } }}
      />
    </UiEntity>
  )
}