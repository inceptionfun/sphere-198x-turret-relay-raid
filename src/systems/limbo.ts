import { movePlayerTo } from '~system/RestrictedActions'
import { engine, Transform } from '@dcl/sdk/ecs'
import { SceneLayout, tuning } from '../config'
import { audio } from '../audioManager'
import { coopBossBalancer } from '../coopBossBalancer'
import { events } from '../core/events'
import { session } from '../state/session'
import { playerSync } from './playerSync'
import { raidTelemetry } from '../telemetry/raidTelemetry'

class LimboController {
  applyDamage(damage: number): void {
    if (session.localPlayerDown) return
    session.localPlayerHealth = Math.max(0, session.localPlayerHealth - damage)
    session.lastPlayerDamageAt = Date.now()
    if (session.localPlayerHealth <= 0) this.sendToLimbo('hp_depleted')
  }

  sendToLimbo(reason = 'hp_depleted'): void {
    if (session.localPlayerDown) return
    session.localPlayerDown = true
    session.localPlayerLimboUntil = Date.now() + tuning.limboSeconds * 1000
    session.setPlayerInLimbo(session.localPlayerId, true)
    playerSync.setLocalLimbo(true, session.localPlayerLimboUntil)
    coopBossBalancer.sendPlayerToLimbo(session.localPlayerId, tuning.limboSeconds)
    audio.playCue('limbo_teleport')
    void movePlayerTo({
      newRelativePosition: SceneLayout.limboTowerPosition,
      cameraTarget: SceneLayout.bossPosition,
      duration: 1
    })
    raidTelemetry.send('limbo_teleport', { reason })
    events.playerDown.emit({ playerId: session.localPlayerId })
  }

  update(dt: number): void {
    if (session.localPlayerDown) {
      if (Date.now() >= session.localPlayerLimboUntil) this.revive()
      return
    }

    // Fall protection: if a player ends up inside the central well, send them to limbo.
    if (session.phase === 'running') {
      const player = Transform.getOrNull(engine.PlayerEntity)
      if (player && player.position.y < 1.0) {
        this.sendToLimbo('void_fall')
      }
    }
  }

  private revive(): void {
    session.localPlayerDown = false
    session.localPlayerHealth = session.localPlayerMaxHealth
    session.setPlayerInLimbo(session.localPlayerId, false)
    playerSync.setLocalLimbo(false, 0)
    coopBossBalancer.releasePlayerFromLimbo(session.localPlayerId)
    audio.playCue('limbo_teleport')
    void movePlayerTo({
      newRelativePosition: SceneLayout.spawnPosition,
      cameraTarget: SceneLayout.bossPosition,
      duration: 1
    })
    events.playerRevived.emit({ playerId: session.localPlayerId })
  }
}

export const limbo = new LimboController()