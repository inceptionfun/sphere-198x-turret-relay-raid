import { movePlayerTo } from '~system/RestrictedActions'
import { CameraMode, CameraType, engine, Transform } from '@dcl/sdk/ecs'
import { SceneLayout } from '../config'
import { GamePhase, session } from '../state/session'

let lastPhase: GamePhase = session.phase

/**
 * Match presentation is hard-coded: third person outside the match, first
 * person while the combat session is running. On the idle -> running
 * transition the local camera is turned toward the boss.
 */
export function updateCameraMode(): void {
  const desiredMode = session.phase === 'running'
    ? CameraType.CT_FIRST_PERSON
    : CameraType.CT_THIRD_PERSON

  const current = CameraMode.getOrNull(engine.RootEntity)
  if (!current || current.mode !== desiredMode) {
    CameraMode.createOrReplace(engine.RootEntity, { mode: desiredMode })
  }

  if (lastPhase !== 'running' && session.phase === 'running') {
    const player = Transform.getOrNull(engine.PlayerEntity)
    if (player) {
      void movePlayerTo({
        newRelativePosition: player.position,
        cameraTarget: SceneLayout.bossPosition,
        duration: 0.25
      })
    }
  }
  lastPhase = session.phase
}