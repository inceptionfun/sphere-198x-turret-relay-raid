import { movePlayerTo } from '~system/RestrictedActions'
import { SceneLayout, tuning } from '../config'
import { audio } from '../audioManager'
import { coopBossBalancer } from '../coopBossBalancer'
import { events } from '../core/events'
import { spawnCascadeExplosions, spawnFireworks } from '../core/vfx'
import { bossSphere } from '../entities/bossSphere'
import { turretManager } from '../entities/turret'
import { bossAI } from './bossAI'
import { droneSystem } from './droneSystem'
import { npcBotSystem } from './npcBotSystem'
import { session } from '../state/session'

class GameLoop {
  private started = false

  start(): void {
    if (this.started) return
    this.started = true
    this.begin()
  }

  update(dt: number): void {
    session.clearWarningIfExpired()
    if (session.phase !== 'running') return

    const elapsed = (Date.now() - session.sessionStartedAt) / 1000
    session.timeLeftSeconds = Math.max(0, tuning.sessionDurationSeconds - elapsed * tuning.timerSpeed)

    if (session.timeLeftSeconds <= 0) {
      this.end('defeat')
      return
    }
    if (bossSphere.hp <= 0 && bossSphere.isDeathSequenceComplete()) {
      this.end('victory')
    }
  }

  restart(): void {
    bossSphere.reset()
    turretManager.reset()
    bossAI.reset()
    droneSystem.reset()
    npcBotSystem.reset()
    coopBossBalancer.resetForNewMatch()
    session.phase = 'running'
    session.sessionStartedAt = Date.now()
    session.timeLeftSeconds = tuning.sessionDurationSeconds
    session.localPlayerHealth = session.localPlayerMaxHealth
    session.localPlayerDown = false
    session.localPlayerLimboUntil = 0
    session.lastPlayerDamageAt = 0
    session.setPlayerInLimbo(session.localPlayerId, false)
    session.hudWarning = ''
    void movePlayerTo({
      newRelativePosition: SceneLayout.spawnPosition,
      cameraTarget: SceneLayout.bossPosition,
      duration: 1
    })
  }

  private begin(): void {
    session.phase = 'running'
    session.sessionStartedAt = Date.now()
    session.timeLeftSeconds = tuning.sessionDurationSeconds
  }

  private end(result: 'victory' | 'defeat'): void {
    session.phase = result
    if (result === 'victory') {
      audio.playCue('victory_explosion')
      events.bossDefeated.emit({ timeLeft: session.timeLeftSeconds })
      const explosionPosition = bossSphere.getExplosionPosition()
      spawnCascadeExplosions(explosionPosition)
      spawnFireworks(explosionPosition)
    } else {
      audio.playCue('hazard_warning')
    }
  }
}

export const gameLoop = new GameLoop()