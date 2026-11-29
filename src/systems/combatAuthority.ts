import { bossSphere } from '../entities/bossSphere'
import { networkSyncConfig } from '../networkConfig'
import { session } from '../state/session'
import { playerSync } from './playerSync'

interface PlayerCombatBaseline {
  damageTotal: number
  shieldBreakRequests: number
}

/**
 * Host-side validation for competitive runs.
 *
 * Clients never write boss HP or shield-disable state directly. They append to
 * monotonically increasing per-player request counters in PlayerState, and the
 * elected host applies the delta to the shared BossState. This follows the same
 * single-writer model as shield rotation and removes CRDT write races on HP.
 */
class CombatAuthority {
  private initialized = false
  private baselines = new Map<string, PlayerCombatBaseline>()

  resetForMatch(): void {
    this.baselines.clear()
    this.captureBaselines(playerSync.getCombatRequests())
    this.initialized = true
  }

  update(): void {
    if (!session.isHost) {
      this.initialized = false
      this.baselines.clear()
      return
    }

    const requests = playerSync.getCombatRequests()
    if (!this.initialized) {
      this.captureBaselines(requests)
      this.initialized = true
      return
    }

    for (const request of requests) {
      let baseline = this.baselines.get(request.playerId)
      if (!baseline) {
        baseline = {
          damageTotal: request.damageTotal,
          shieldBreakRequests: request.shieldBreakRequests
        }
        this.baselines.set(request.playerId, baseline)
        continue
      }

      const rawDamageDelta = request.damageTotal - baseline.damageTotal
      if (Number.isFinite(rawDamageDelta) && rawDamageDelta > 0) {
        const validatedDamage = Math.min(rawDamageDelta, networkSyncConfig.maxDamagePerUpdate)
        bossSphere.applyAuthoritativeDamage(validatedDamage)
        baseline.damageTotal = request.damageTotal
      }

      const shieldBreakDelta = request.shieldBreakRequests - baseline.shieldBreakRequests
      if (shieldBreakDelta > 0) {
        bossSphere.applyAuthoritativeShieldBreak()
        baseline.shieldBreakRequests = request.shieldBreakRequests
      }
    }
  }

  private captureBaselines(requests: { playerId: string; damageTotal: number; shieldBreakRequests: number }[]): void {
    this.baselines.clear()
    for (const request of requests) {
      this.baselines.set(request.playerId, {
        damageTotal: request.damageTotal,
        shieldBreakRequests: request.shieldBreakRequests
      })
    }
  }
}

export const combatAuthority = new CombatAuthority()