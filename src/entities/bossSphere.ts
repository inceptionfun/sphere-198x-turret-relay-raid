import { engine, Entity, Schemas, Transform } from '@dcl/sdk/ecs'
import { Quaternion, Vector3 } from '@dcl/sdk/math'
import { syncEntity } from '@dcl/sdk/network'
import { BOSS_POSITION, BOSS_RADIUS, tuning } from '../config'
import { networkSyncConfig } from '../networkConfig'
import { audio } from '../audioManager'
import { events, NetworkEvent } from '../core/events'
import { networkBus } from '../core/networkBus'
import { applyBossDamage } from '../gameplay/bossHealth'
import { limbo } from '../systems/limbo'
import { matchStats } from '../state/matchStats'
import { playerSync } from '../systems/playerSync'
import { coopBossBalancer } from '../coopBossBalancer'
import { getScaledBossMaxHp } from '../gameplay/coopScaling'
import { raidTelemetry } from '../telemetry/raidTelemetry'
import { session } from '../state/session'
import { ArenaRefs, RADIAL_SCALE } from './orbitalArena'

const BossState = engine.defineComponent('sphere198x::BossState', {
  hp: Schemas.Float,
  maxHp: Schemas.Float,
  shieldDisabledUntil: Schemas.Int64,
  shieldAngle: Schemas.Float,
  shieldAngleUpdatedAt: Schemas.Int64
})

enum BossSyncIds {
  BOSS_STATE = 19801
}

function normalizeDegrees(value: number): number {
  return ((value % 360) + 360) % 360
}

function shortestAngleDelta(target: number, current: number): number {
  let delta = normalizeDegrees(target - current)
  if (delta > 180) delta -= 360
  return delta
}

class BossSphere {
  entity!: Entity
  shieldPivotEntity!: Entity
  private stateEntity!: Entity
  phase = 1
  shieldAngle = 0
  coreExposed = false
  droneCount = 0
  private lastShieldSyncAt = 0
  private lastAuthorityId = ''
  private lastObservedPhase = 1
  private lastScaledPlayerCount = 0
  private deathState: 'alive' | 'complete' = 'alive'

  get hp(): number {
    if (!this.stateEntity) return tuning.bossHp
    return BossState.get(this.stateEntity).hp
  }

  get maxHp(): number {
    if (!this.stateEntity) return tuning.bossHp
    return BossState.get(this.stateEntity).maxHp
  }

  isDeathSequenceComplete(): boolean {
    return this.deathState === 'complete'
  }

  getExplosionPosition(): Vector3 {
    return Vector3.create(BOSS_POSITION.x, BOSS_POSITION.y, BOSS_POSITION.z)
  }

  initFromArena(refs: ArenaRefs): void {
    this.entity = refs.bossRoot
    this.shieldPivotEntity = refs.shieldPivot

    this.stateEntity = engine.addEntity()
    BossState.create(this.stateEntity, {
      hp: tuning.bossHp,
      maxHp: tuning.bossHp,
      shieldDisabledUntil: 0,
      shieldAngle: 0,
      shieldAngleUpdatedAt: 0
    })
    syncEntity(this.stateEntity, [BossState.componentId], BossSyncIds.BOSS_STATE)
  }

  bindNetworkEvents(): void {
    networkBus.on(NetworkEvent.BOSS_PHASE_CHANGE, (event) => {
      this.applyPhaseChangeEffect(event.phase, event.weaponMode)
    })
  }

  getSnapshot(): { hp: number; maxHp: number; shieldHp: number; phase: number; shieldDisabled: boolean } {
    const disabled = this.stateEntity
      ? Date.now() < BossState.get(this.stateEntity).shieldDisabledUntil
      : false
    return {
      hp: this.hp,
      maxHp: this.maxHp,
      shieldHp: disabled ? 0 : 100,
      phase: this.phase,
      shieldDisabled: disabled
    }
  }
  update(dt: number): void {
    if (this.deathState === 'complete' || this.hp <= 0) return
    if (session.phase !== 'running') return

    if (session.isHost && this.stateEntity) this.syncCoopBossHp()

    this.phase =
      this.hp / this.maxHp <= tuning.phase3HpPercent
        ? 3
        : this.hp / this.maxHp <= tuning.phase2HpPercent
          ? 2
          : 1
    this.coreExposed = this.phase === 3

    if (this.phase !== this.lastObservedPhase) {
      this.lastObservedPhase = this.phase
      if (session.isHost) {
        const weaponMode = this.weaponModeForPhase(this.phase)
        this.applyPhaseChangeEffect(this.phase, weaponMode)
        networkBus.emit(NetworkEvent.BOSS_PHASE_CHANGE, { phase: this.phase, weaponMode })
        raidTelemetry.send('boss_phase_change', {
          phase: this.phase,
          weaponMode,
          bossHp: this.hp
        }, `boss_phase:${this.phase}`, 500)
      }
    }

    const rotSpeed =
      this.phase >= 3
        ? tuning.shieldRotationDegPerSec * 1.6
        : tuning.shieldRotationDegPerSec

    if (this.stateEntity) {
      const authorityId = session.hostPlayerId
      const authorityChanged = this.lastAuthorityId !== '' && this.lastAuthorityId !== authorityId
      if (authorityChanged) {
        // Align to the last published angle before taking over or resuming
        // local prediction, so host migration does not visibly snap the shield.
        this.shieldAngle = BossState.get(this.stateEntity).shieldAngle
      }
      this.lastAuthorityId = authorityId

      if (session.isHost) {
        // One elected client advances the canonical shield angle and publishes it
        // at a low fixed rate so remote clients do not fight over the CRDT field.
        this.shieldAngle = normalizeDegrees(this.shieldAngle + rotSpeed * dt)
        const now = Date.now()
        if (now - this.lastShieldSyncAt >= networkSyncConfig.shieldAngleIntervalMs) {
          const state = BossState.getMutable(this.stateEntity)
          state.shieldAngle = this.shieldAngle
          state.shieldAngleUpdatedAt = now
          this.lastShieldSyncAt = now
        }
      } else {
        // Remote clients keep a smooth local prediction and gently converge to
        // the authoritative angle. This avoids visible snapping at 10 Hz.
        const state = BossState.get(this.stateEntity)
        this.shieldAngle = normalizeDegrees(this.shieldAngle + rotSpeed * dt)
        const correction = shortestAngleDelta(state.shieldAngle, this.shieldAngle)
        if (Math.abs(correction) > 0.5) {
          this.shieldAngle = normalizeDegrees(
            this.shieldAngle + correction * Math.min(1, dt * networkSyncConfig.shieldCorrectionRate)
          )
        }
      }
    }

    const shieldTransform = Transform.getMutable(this.shieldPivotEntity)
    shieldTransform.rotation = Quaternion.fromEulerDegrees(0, this.shieldAngle, 0)

    // Player touching the boss core takes 1000% damage (instant limbo).
    const player = Transform.getOrNull(engine.PlayerEntity)
    if (player) {
      const bossPos = Transform.get(this.entity).position
      const contactRadius = BOSS_RADIUS * RADIAL_SCALE + 1.0
      if (Vector3.distance(player.position, bossPos) <= contactRadius) {
        limbo.applyDamage(1000)
      }
    }
  }

  private syncCoopBossHp(): void {
    const playerCount = coopBossBalancer.getActiveDeckPlayersCount()
    if (playerCount === this.lastScaledPlayerCount) return

    const current = BossState.get(this.stateEntity)
    const ratio = current.maxHp > 0 ? current.hp / current.maxHp : 1
    const targetMaxHp = getScaledBossMaxHp(tuning.bossHp, playerCount)
    this.lastScaledPlayerCount = playerCount
    if (Math.abs(current.maxHp - targetMaxHp) < 0.01) return

    const state = BossState.getMutable(this.stateEntity)
    state.maxHp = targetMaxHp
    state.hp = Math.max(0, targetMaxHp * ratio)
  }
  isShieldUp(turretAngleDeg: number): boolean {
    if (this.hp <= 0 || !this.stateEntity) return false
    if (Date.now() < BossState.get(this.stateEntity).shieldDisabledUntil) return false
    const diff = normalizeDegrees(turretAngleDeg - this.shieldAngle)
    return diff < tuning.shieldArcDegrees / 2 || diff > 360 - tuning.shieldArcDegrees / 2
  }

  requestShieldBreak(): void {
    playerSync.queueLocalShieldBreak()
  }

  applyAuthoritativeShieldBreak(): void {
    if (!session.isHost || !this.stateEntity) return
    const state = BossState.getMutable(this.stateEntity)
    state.shieldDisabledUntil = Date.now() + 6000
    raidTelemetry.send('shield_break', {
      phase: this.phase,
      bossHp: this.hp
    }, 'shield_break', 1000)
  }

  requestDamage(damage: number): void {
    playerSync.queueLocalDamage(damage)
  }

  applyAuthoritativeDamage(damage: number): void {
    if (!session.isHost) return
    const currentHp = this.hp
    if (currentHp <= 0 || !this.stateEntity || this.deathState !== 'alive') return
    const finalDamage = this.coreExposed ? damage * 1.5 : damage
    const result = applyBossDamage(currentHp, finalDamage)
    const state = BossState.getMutable(this.stateEntity)
    state.hp = result.hp
    matchStats.addDamage(finalDamage)
    events.bossHit.emit({ damage: finalDamage, hp: state.hp, maxHp: state.maxHp, phase: this.phase })
    if (result.defeatedNow && this.deathState === 'alive') {
      this.deathState = 'complete'
      events.bossHealthDepleted.emit({})
    }
  }

  private weaponModeForPhase(phase: number): string {
    if (phase >= 3) return 'OVERDRIVE'
    if (phase === 2) return 'LASER_DRONES'
    return 'MORTAR'
  }

  private applyPhaseChangeEffect(phase: number, weaponMode: string): void {
    session.setWarning(`BOSS PHASE ${phase} - ${weaponMode}`, 2)
    audio.play('hazard_warning', { volume: 1.1, cooldown: 1.5 })
  }
  reset(): void {
    this.phase = 1
    this.shieldAngle = 0
    this.coreExposed = false
    this.droneCount = 0
    this.lastShieldSyncAt = 0
    this.lastAuthorityId = ''
    this.lastObservedPhase = 1
    this.lastScaledPlayerCount = 0
    this.deathState = 'alive'
    if (this.entity) {
      const t = Transform.getMutable(this.entity)
      t.position = BOSS_POSITION
      t.scale = Vector3.create(RADIAL_SCALE, RADIAL_SCALE, RADIAL_SCALE)
    }
    if (this.stateEntity) {
      const state = BossState.getMutable(this.stateEntity)
      state.hp = tuning.bossHp
      state.maxHp = tuning.bossHp
      state.shieldDisabledUntil = 0
      state.shieldAngle = 0
      state.shieldAngleUpdatedAt = Date.now()
    }
  }
}

export const bossSphere = new BossSphere()