import { engine, Entity, Schemas, Transform } from '@dcl/sdk/ecs'
import { Quaternion, Vector3 } from '@dcl/sdk/math'
import { syncEntity } from '@dcl/sdk/network'
import { BOSS_POSITION, BOSS_RADIUS, tuning } from '../config'
import { events } from '../core/events'
import { limbo } from '../systems/limbo'
import { ArenaRefs, RADIAL_SCALE } from './orbitalArena'

const BossState = engine.defineComponent('sphere198x::BossState', {
  hp: Schemas.Float,
  maxHp: Schemas.Float,
  shieldDisabledUntil: Schemas.Int64
})

enum BossSyncIds {
  BOSS_STATE = 19801
}

class BossSphere {
  entity!: Entity
  shieldPivotEntity!: Entity
  private stateEntity!: Entity
  phase = 1
  shieldAngle = 0
  coreExposed = false
  droneCount = 0
  private bobTime = 0
  private deathState: 'alive' | 'rising' | 'complete' = 'alive'
  private deathTimer = 0
  private readonly deathRiseDuration = 2.5
  private readonly deathRiseHeight = 18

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
    return Vector3.create(BOSS_POSITION.x, BOSS_POSITION.y + this.deathRiseHeight, BOSS_POSITION.z)
  }

  initFromArena(refs: ArenaRefs): void {
    this.entity = refs.bossRoot
    this.shieldPivotEntity = refs.shieldPivot

    this.stateEntity = engine.addEntity()
    BossState.create(this.stateEntity, {
      hp: tuning.bossHp,
      maxHp: tuning.bossHp,
      shieldDisabledUntil: 0
    })
    syncEntity(this.stateEntity, [BossState.componentId], BossSyncIds.BOSS_STATE)
  }

  update(dt: number): void {
    if (this.deathState === 'rising') {
      this.deathTimer += dt
      const t = Math.min(1, this.deathTimer / this.deathRiseDuration)
      Transform.getMutable(this.entity).position.y = BOSS_POSITION.y + this.deathRiseHeight * t * t
      if (t >= 1) {
        this.deathState = 'complete'
        Transform.getMutable(this.entity).scale = Vector3.Zero()
      }
      return
    }
    if (this.deathState === 'complete' || this.hp <= 0) return

    this.bobTime += dt
    Transform.getMutable(this.entity).position.y = BOSS_POSITION.y + Math.sin(this.bobTime * 0.35) * 0.5
    const rotSpeed =
      this.phase >= 3
        ? tuning.shieldRotationDegPerSec * 1.6
        : tuning.shieldRotationDegPerSec

    this.shieldAngle = (this.shieldAngle + rotSpeed * dt) % 360

    const shieldTransform = Transform.getMutable(this.shieldPivotEntity)
    shieldTransform.rotation = Quaternion.fromEulerDegrees(0, this.shieldAngle, 0)

    this.phase =
      this.hp / this.maxHp <= tuning.phase3HpPercent
        ? 3
        : this.hp / this.maxHp <= tuning.phase2HpPercent
          ? 2
          : 1
    this.coreExposed = this.phase === 3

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

  isShieldUp(turretAngleDeg: number): boolean {
    if (this.hp <= 0 || !this.stateEntity) return false
    if (Date.now() < BossState.get(this.stateEntity).shieldDisabledUntil) return false
    let diff = (turretAngleDeg - this.shieldAngle) % 360
    if (diff < 0) diff += 360
    return diff < tuning.shieldArcDegrees / 2 || diff > 360 - tuning.shieldArcDegrees / 2
  }

  breakShield(): void {
    if (!this.stateEntity) return
    const state = BossState.getMutable(this.stateEntity)
    state.shieldDisabledUntil = Date.now() + 6000
  }

  takeDamage(damage: number): void {
    const currentHp = this.hp
    if (currentHp <= 0 || !this.stateEntity || this.deathState !== 'alive') return
    const finalDamage = this.coreExposed ? damage * 1.5 : damage
    const state = BossState.getMutable(this.stateEntity)
    state.hp = Math.max(0, currentHp - finalDamage)
    events.bossHit.emit({ damage: finalDamage, hp: state.hp, maxHp: state.maxHp, phase: this.phase })
    if (state.hp <= 0) {
      this.deathState = 'rising'
      this.deathTimer = 0
    }
  }

  reset(): void {
    this.phase = 1
    this.shieldAngle = 0
    this.coreExposed = false
    this.droneCount = 0
    this.bobTime = 0
    this.deathState = 'alive'
    this.deathTimer = 0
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
    }
  }
}

export const bossSphere = new BossSphere()