import { engine, Entity, Material, MeshRenderer, Transform } from '@dcl/sdk/ecs'
import { Color4, Quaternion, Vector3 } from '@dcl/sdk/math'
import { SceneLayout, tuning } from '../config'
import { events } from '../core/events'

class BossSphere {
  entity!: Entity
  shieldArcEntity!: Entity
  hp = tuning.bossHp
  maxHp = tuning.bossHp
  phase = 1
  shieldAngle = 0
  shieldDownUntil = 0
  coreExposed = false
  droneCount = 0

  init(): void {
    this.entity = engine.addEntity()
    Transform.create(this.entity, { position: SceneLayout.bossPosition, scale: Vector3.create(6, 6, 6) })
    MeshRenderer.setSphere(this.entity)
    Material.setPbrMaterial(this.entity, { albedoColor: Color4.fromHexString('#3a2f4a'), emissiveColor: { r: 0.6, g: 0.1, b: 0.7 }, emissiveIntensity: 1.5, metallic: 0.8, roughness: 0.25 })

    this.shieldArcEntity = engine.addEntity()
    Transform.create(this.shieldArcEntity, { position: SceneLayout.bossPosition, scale: Vector3.create(7.4, 0.4, 3.0) })
    MeshRenderer.setBox(this.shieldArcEntity)
    Material.setPbrMaterial(this.shieldArcEntity, { albedoColor: Color4.create(0.2, 0.8, 1, 0.55), emissiveColor: { r: 0.2, g: 0.8, b: 1 }, emissiveIntensity: 2, metallic: 0.2, roughness: 0.2 })
  }

  update(dt: number): void {
    if (this.hp <= 0) return
    const rotSpeed = this.phase >= 3 ? tuning.shieldRotationDegPerSec * 1.6 : tuning.shieldRotationDegPerSec
    this.shieldAngle = (this.shieldAngle + rotSpeed * dt) % 360

    const shieldTransform = Transform.getMutable(this.shieldArcEntity)
    shieldTransform.position = SceneLayout.bossPosition
    shieldTransform.rotation = Quaternion.fromEulerDegrees(0, this.shieldAngle, 0)

    this.phase = this.hp / this.maxHp <= tuning.phase3HpPercent ? 3 : this.hp / this.maxHp <= tuning.phase2HpPercent ? 2 : 1
    this.coreExposed = this.phase === 3

    // Clean visual phase tint.
    Material.setPbrMaterial(this.entity, {
      albedoColor: this.phase === 3 ? Color4.fromHexString('#ff4fd8') : this.phase === 2 ? Color4.fromHexString('#ff8c2a') : Color4.fromHexString('#3a2f4a'),
      emissiveColor: this.phase === 3 ? { r: 1, g: 0.2, b: 0.8 } : this.phase === 2 ? { r: 1, g: 0.5, b: 0.1 } : { r: 0.6, g: 0.1, b: 0.7 },
      emissiveIntensity: 1.5,
      metallic: 0.8,
      roughness: 0.25
    })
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

