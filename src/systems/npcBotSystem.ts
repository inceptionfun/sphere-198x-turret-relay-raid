import { Animator, engine, Entity, GltfContainer, TextShape, Transform } from '@dcl/sdk/ecs'
import { Color3, Color4, Quaternion, Vector3 } from '@dcl/sdk/math'
import { SceneLayout, tuning } from '../config'
import { audio } from '../audioManager'
import { coopBossBalancer } from '../coopBossBalancer'
import { spawnProjectile } from '../core/vfx'
import { bossSphere } from '../entities/bossSphere'
import { turretManager } from '../entities/turret'
import { session } from '../state/session'

const NPC_DRONE_MODEL = 'assets/models/npc_drone.glb'
const NPC_DRONE_CLIP = 'DroneShotGunShoot'
const NPC_DRONE_HOVER_Y = 1.4

class NpcBotSystem {
  enabled = false
  private root!: Entity
  private droneEntity!: Entity
  private currentSlot = 0
  private moveCooldown = 3
  private fireCooldown = 1.5
  private bobTime = 0

  init(): void {
    this.root = engine.addEntity()
    Transform.create(this.root, { position: this.slotPosition(0) })

    this.droneEntity = engine.addEntity()
    Transform.create(this.droneEntity, {
      parent: this.root,
      position: Vector3.create(0, NPC_DRONE_HOVER_Y, 0),
      scale: Vector3.create(1.4, 1.4, 1.4)
    })
    GltfContainer.create(this.droneEntity, { src: NPC_DRONE_MODEL })
    Animator.create(this.droneEntity, {
      states: [
        {
          clip: NPC_DRONE_CLIP,
          playing: false,
          loop: false,
          shouldReset: true,
          weight: 1,
          speed: 1
        }
      ]
    })

    const label = engine.addEntity()
    Transform.create(label, {
      parent: this.root,
      position: Vector3.create(0, 2.45, 0)
    })
    TextShape.create(label, {
      text: 'RELAY-DRONE (NPC)',
      fontSize: 1.0,
      textColor: Color4.White(),
      outlineColor: Color3.Black(),
      outlineWidth: 0.12
    })

    this.faceBoss()
    this.setEnabled(false, false)
  }

  setEnabled(enabled: boolean, announce = true): void {
    this.enabled = enabled
    coopBossBalancer.setNpcBotActive(enabled)

    if (this.root) {
      Transform.getMutable(this.root).scale = enabled
        ? Vector3.create(1, 1, 1)
        : Vector3.Zero()
      if (enabled) {
        this.currentSlot = 0
        this.moveCooldown = 3
        this.fireCooldown = 1.5
        this.bobTime = 0
        Transform.getMutable(this.root).position = this.slotPosition(0)
        this.faceBoss()
      }
    }

    if (announce) {
      session.setWarning(enabled ? 'NPC BOT ENABLED' : 'NPC BOT DISABLED', 1.5)
    }
  }

  toggle(): void {
    this.setEnabled(!this.enabled)
  }

  reset(): void {
    if (!this.enabled) {
      if (this.root) Transform.getMutable(this.root).scale = Vector3.Zero()
      return
    }
    this.currentSlot = 0
    this.moveCooldown = 3
    this.fireCooldown = 1.5
    this.bobTime = 0
    if (this.root) {
      Transform.getMutable(this.root).position = this.slotPosition(0)
      this.faceBoss()
    }
  }

  update(dt: number): void {
    if (!this.enabled || session.phase !== 'running' || !this.root) return

    this.bobTime += dt
    if (this.droneEntity) {
      Transform.getMutable(this.droneEntity).position.y =
        NPC_DRONE_HOVER_Y + Math.sin(this.bobTime * 2.2) * 0.12
    }

    this.moveCooldown -= dt
    if (this.moveCooldown <= 0) {
      this.moveCooldown = 6
      this.currentSlot = (this.currentSlot + 1) % turretManager.turrets.length
      Transform.getMutable(this.root).position = this.slotPosition(this.currentSlot)
      this.faceBoss()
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
    const muzzle = Vector3.create(origin.x, origin.y + 1.5, origin.z)
    Animator.playSingleAnimation(this.droneEntity, NPC_DRONE_CLIP, true)
    spawnProjectile(muzzle, target, Color4.create(0.1, 0.9, 1, 1), 220)
    audio.playTurretShot('kinetic', muzzle, 0.9)
    bossSphere.requestDamage(45 * coopBossBalancer.getDamageMultiplier())
  }

  private faceBoss(): void {
    if (!this.root) return
    const position = Transform.get(this.root).position
    Transform.getMutable(this.root).rotation = Quaternion.fromLookAt(position, SceneLayout.bossPosition)
  }

  private slotPosition(index: number): Vector3 {
    const def = turretManager.turrets[index]?.def
    if (!def) return SceneLayout.spawnPosition
    return Vector3.create(def.position.x, def.position.y, def.position.z)
  }
}

export const npcBotSystem = new NpcBotSystem()