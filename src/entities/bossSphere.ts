import { Entity, Transform } from '@dcl/sdk/ecs'
import { Quaternion } from '@dcl/sdk/math'
import { tuning } from '../config'
import { events } from '../core/events'
import { ArenaRefs } from './orbitalArena'

class BossSphere {
  entity!: Entity
  shieldPivotEntity!: Entity
  hp = tuning.bossHp
  maxHp = tuning.bossHp
  phase = 1
  shieldAngle = 0
  shieldDownUntil = 0
  coreExposed = false
  droneCount = 0

  initFromArena(refs: ArenaRefs): void {
    this.entity = refs.bossRoot
    this.shieldPivotEntity = refs.shieldPivot
    this.hp = tuning.bossHp
    this.maxHp = tuning.bossHp
  }

  update(dt: number): void {
    if (this.hp <= 0) return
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
  }

  isShieldUp(turretAngleDeg: number): boolean {
    if (this.hp <= 0) return false
    if (Date.now() < this.shieldDownUntil) return false
    let diff = (turretAngleDeg - this.shieldAngle) % 360
    if (diff < 0) diff += 360
    return diff < tuning.shieldArcDegrees / 2 || diff > 360 - tuning.shieldArcDegrees / 2
  }

  breakShield(): void {
    this.shieldDownUntil = Date.now() + 6000
  }

  takeDamage(damage: number): void {
    if (this.hp <= 0) return
    const finalDamage = this.coreExposed ? damage * 1.5 : damage
    this.hp = Math.max(0, this.hp - finalDamage)
    events.bossHit.emit({ damage: finalDamage, hp: this.hp, maxHp: this.maxHp, phase: this.phase })
    if (this.hp <= 0) {
      events.bossDefeated.emit({ timeLeft: 0 })
    }
  }

  reset(): void {
    this.hp = tuning.bossHp
    this.maxHp = tuning.bossHp
    this.phase = 1
    this.shieldAngle = 0
    this.shieldDownUntil = 0
    this.coreExposed = false
    this.droneCount = 0
  }
}

export const bossSphere = new BossSphere()