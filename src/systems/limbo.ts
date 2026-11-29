import { movePlayerTo } from '~system/RestrictedActions'
import { SceneLayout, tuning } from '../config'
import { audio } from '../audioManager'
import { coopBossBalancer } from '../coopBossBalancer'
import { events } from '../core/events'
import { session } from '../state/session'

class LimboController {
  applyDamage(damage: number): void {
    if (session.localPlayerDown) return
    session.localPlayerHealth = Math.max(0, session.localPlayerHealth - damage)
    if (session.localPlayerHealth <= 0) this.sendToLimbo()
  }

  sendToLimbo(): void {
    if (session.localPlayerDown) return
    session.localPlayerDown = true
    session.localPlayerLimboUntil = Date.now() + tuning.limboSeconds * 1000
    session.setPlayerInLimbo(session.localPlayerId, true)
    audio.playCue('limbo_teleport')
    void movePlayerTo({
      newRelativePosition: SceneLayout.limboTowerPosition,
      cameraTarget: SceneLayout.bossPosition,
      duration: 1
    })
    events.playerDown.emit({ playerId: session.localPlayerId })
  }

  update(dt: number): void {
    if (!session.localPlayerDown) return
    if (Date.now() >= session.localPlayerLimboUntil) this.revive()
  }

  private revive(): void {
    session.localPlayerDown = false
    session.localPlayerHealth = session.localPlayerMaxHealth
    session.setPlayerInLimbo(session.localPlayerId, false)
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