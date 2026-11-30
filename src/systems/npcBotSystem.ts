import { engine, Entity, Material, MeshRenderer, TextShape, Transform } from '@dcl/sdk/ecs'
import { Color3, Color4, Vector3 } from '@dcl/sdk/math'
import { SceneLayout, tuning } from '../config'
import { audio } from '../audioManager'
import { coopBossBalancer } from '../coopBossBalancer'
import { spawnProjectile } from '../core/vfx'
import { bossSphere } from '../entities/bossSphere'
import { turretManager } from '../entities/turret'
import { session } from '../state/session'

class NpcBotSystem {
  private root!: Entity
  private currentSlot = 0
  private moveCooldown = 3
  private fireCooldown = 1.5

  init(): void {
    this.root = engine.addEntity()
    Transform.create(this.root, { position: this.slotPosition(0) })

    const body = engine.addEntity()
    Transform.create(body, {
      parent: this.root,
      position: Vector3.create(0, 0.6, 0),
      scale: Vector3.create(0.8, 1.2, 0.8)
    })
    MeshRenderer.setCylinder(body)
    Material.setPbrMaterial(body, {
      albedoColor: Color4.create(0.1, 0.85, 1, 1),
      emissiveColor: Color4.create(0.05, 0.65, 1, 1),
      emissiveIntensity: 1.6,
      metallic: 0.4,
      roughness: 0.35
    })

    const head = engine.addEntity()
    Transform.create(head, {
      parent: this.root,
      position: Vector3.create(0, 1.5, 0),
      scale: Vector3.create(0.6, 0.6, 0.6)
    })
    MeshRenderer.setSphere(head)
    Material.setPbrMaterial(head, {
      albedoColor: Color4.create(0.95, 0.35, 0.08, 1),
      emissiveColor: Color4.create(1, 0.3, 0.05, 1),
      emissiveIntensity: 2.5,
      metallic: 0.2,
      roughness: 0.3
    })

    const label = engine.addEntity()
    Transform.create(label, {
      parent: this.root,
      position: Vector3.create(0, 2.3, 0)
    })
    TextShape.create(label, {
      text: 'RELAY-BOT (NPC)',
      fontSize: 1.1,
      textColor: Color4.White(),
      outlineColor: Color3.Black(),
      outlineWidth: 0.12
    })

    coopBossBalancer.setNpcBotActive(true)
  }

  reset(): void {
    this.currentSlot = 0
    this.moveCooldown = 3
    this.fireCooldown = 1.5
    if (this.root) {
      Transform.getMutable(this.root).position = this.slotPosition(0)
    }
  }

  update(dt: number): void {
    if (session.phase !== 'running' || !this.root) return

    this.moveCooldown -= dt
    if (this.moveCooldown <= 0) {
      this.moveCooldown = 6
      this.currentSlot = (this.currentSlot + 1) % turretManager.turrets.length
      Transform.getMutable(this.root).position = this.slotPosition(this.currentSlot)
    }

    this.fireCooldown -= dt
    if (this.fireCooldown <= 0) {
      this.fireCooldown = 0.6
      this.fire()
    }
  }

  private fire(): void {
    const origin = Transform.get(this.root).position
    const target = SceneLayout.bossPosition
    const muzzle = Vector3.create(origin.x, origin.y + 1.3, origin.z)
    spawnProjectile(muzzle, target, Color4.create(0.1, 0.9, 1, 1), 220)
    audio.playTurretShot('kinetic', muzzle, 0.9)
    bossSphere.requestDamage(45 * coopBossBalancer.getDamageMultiplier())
  }

  private slotPosition(index: number): Vector3 {
    const def = turretManager.turrets[index]?.def
    if (!def) return SceneLayout.spawnPosition
    return Vector3.create(def.position.x, def.position.y, def.position.z)
  }
}

export const npcBotSystem = new NpcBotSystem()