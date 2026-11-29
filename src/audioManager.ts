import { AudioSource, engine, Entity, Transform } from '@dcl/sdk/ecs'
import * as utils from '@dcl-sdk/utils'
import { Vector3 } from '@dcl/sdk/math'

const CUE_PATHS: Record<string, string> = {
  turret_fire: 'assets/audio/turret_fire.mp3',
  shield_hit: 'assets/audio/shield_hit.mp3',
  shield_break: 'assets/audio/shield_break.mp3',
  hull_hit: 'assets/audio/hull_hit.mp3',
  overheat_alarm: 'assets/audio/overheat_alarm.mp3',
  hazard_warning: 'assets/audio/hazard_warning.mp3',
  mortar_impact: 'assets/audio/mortar_impact.mp3',
  limbo_teleport: 'assets/audio/limbo_teleport.mp3',
  victory_explosion: 'assets/audio/victory_explosion.mp3'
}

const CUE_DURATIONS: Record<string, number> = {
  turret_fire: 0.4,
  shield_hit: 0.3,
  shield_break: 0.9,
  hull_hit: 0.3,
  overheat_alarm: 0.7,
  hazard_warning: 1.9,
  mortar_impact: 1.0,
  limbo_teleport: 0.8,
  victory_explosion: 3.2
}

export class AudioManager {
  private lastPlayedAt = new Map<string, number>()

  playCue(name: string, position?: Vector3, volume = 0.8): void {
    console.log(`[audio] ${name}`)
    const clip = CUE_PATHS[name] ?? `assets/audio/${name}.mp3`
    const duration = CUE_DURATIONS[name] ?? 1.0

    const entity: Entity = engine.addEntity()
    Transform.create(entity, { position: position ?? Vector3.Zero() })
    AudioSource.create(entity, {
      audioClipUrl: clip,
      playing: true,
      loop: false,
      volume
    })
    utils.timers.setTimeout(() => engine.removeEntity(entity), (duration + 0.5) * 1000)
  }

  play(name: string, opts?: { position?: Vector3; volume?: number; cooldown?: number }): void {
    const now = Date.now()
    const cooldown = opts?.cooldown ?? 0
    const last = this.lastPlayedAt.get(name) ?? 0
    if (cooldown > 0 && now - last < cooldown * 1000) return
    this.lastPlayedAt.set(name, now)
    this.playCue(name, opts?.position, opts?.volume ?? 0.8)
  }

  playTurretShot(type: string, position?: Vector3): void {
    this.play('turret_fire', { position, volume: 0.7, cooldown: 0.05 })
  }
}

export const audioManager = new AudioManager()
export const audio = audioManager