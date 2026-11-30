import { AudioSource, engine, Entity, Transform } from '@dcl/sdk/ecs'
import * as utils from '@dcl-sdk/utils'
import { Vector3 } from '@dcl/sdk/math'

const CUE_PATHS: Record<string, string> = {
  turret_fire: 'assets/audio/turret_fire.mp3',
  turret_fire_emp: 'assets/audio/turret_fire_emp.mp3',
  turret_fire_plasma: 'assets/audio/turret_fire_plasma.mp3',
  turret_fire_kinetic: 'assets/audio/turret_fire_kinetic.mp3',
  turret_fire_flak: 'assets/audio/turret_fire_flak.mp3',
  turret_fire_railgun: 'assets/audio/turret_fire_railgun.mp3',
  shield_hit: 'assets/audio/shield_hit.mp3',
  shield_break: 'assets/audio/shield_break.mp3',
  hull_hit: 'assets/audio/hull_hit.mp3',
  overheat_alarm: 'assets/audio/overheat_alarm.mp3',
  steam_vent: 'assets/audio/steam_vent.mp3',
  hazard_warning: 'assets/audio/hazard_warning.mp3',
  mortar_impact: 'assets/audio/mortar_impact.mp3',
  limbo_teleport: 'assets/audio/limbo_teleport.mp3',
  victory_explosion: 'assets/audio/victory_explosion.mp3',
  turret_switch: 'assets/audio/turret_switch.mp3'
}

const CUE_DURATIONS: Record<string, number> = {
  turret_fire: 0.55,
  turret_fire_emp: 0.95,
  turret_fire_plasma: 0.85,
  turret_fire_kinetic: 0.6,
  turret_fire_flak: 0.9,
  turret_fire_railgun: 1.25,
  shield_hit: 0.6,
  shield_break: 1.25,
  hull_hit: 0.55,
  overheat_alarm: 1.4,
  steam_vent: 1.2,
  hazard_warning: 2.0,
  mortar_impact: 2.3,
  limbo_teleport: 1.4,
  victory_explosion: 3.5,
  turret_switch: 0.19
}
const CUE_VOLUMES: Record<string, number> = {
  turret_fire: 1.15,
  turret_fire_emp: 1.3,
  turret_fire_plasma: 1.25,
  turret_fire_kinetic: 1.2,
  turret_fire_flak: 1.3,
  turret_fire_railgun: 1.35,
  shield_hit: 1.15,
  shield_break: 1.4,
  hull_hit: 1.3,
  overheat_alarm: 1.2,
  steam_vent: 1.1,
  hazard_warning: 1.15,
  mortar_impact: 1.5,
  limbo_teleport: 1.35,
  victory_explosion: 1.75,
  turret_switch: 0.9
}

const CUE_COOLDOWNS: Record<string, number> = {
  turret_fire: 0.1,
  turret_fire_emp: 0.35,
  turret_fire_plasma: 0.3,
  turret_fire_kinetic: 0.18,
  turret_fire_flak: 0.25,
  turret_fire_railgun: 0.5,
  shield_hit: 0.1,
  shield_break: 0.3,
  hull_hit: 0.1,
  overheat_alarm: 1.0,
  steam_vent: 1.0,
  hazard_warning: 1.5,
  mortar_impact: 0.3,
  limbo_teleport: 0.4,
  victory_explosion: 0,
  turret_switch: 0.12
}

const TURRET_FIRE_CUES: Record<string, string> = {
  emp: 'turret_fire_emp',
  plasma: 'turret_fire_plasma',
  kinetic: 'turret_fire_kinetic',
  flak: 'turret_fire_flak',
  railgun: 'turret_fire_railgun'
}

const MUSIC_PATHS: Record<string, string> = {
  battle: 'assets/audio/battle_8bit.mp3'
}

const MAX_CONCURRENT_CUES = 24

export class AudioManager {
  private lastPlayedAt = new Map<string, number>()
  private activeCues = new Set<Entity>()
  private musicEntity?: Entity

  playCue(name: string, position?: Vector3, volumeMultiplier = 1): void {
    if (this.activeCues.size >= MAX_CONCURRENT_CUES) return

    const clip = CUE_PATHS[name] ?? `assets/audio/${name}.mp3`
    const duration = CUE_DURATIONS[name] ?? 1.0
    const volume = (CUE_VOLUMES[name] ?? 1.2) * volumeMultiplier

    const entity: Entity = engine.addEntity()
    Transform.create(entity, { position: position ?? Vector3.Zero() })
    AudioSource.create(entity, {
      audioClipUrl: clip,
      playing: true,
      loop: false,
      volume
    })
    this.activeCues.add(entity)
    utils.timers.setTimeout(() => {
      this.activeCues.delete(entity)
      engine.removeEntity(entity)
    }, (duration + 0.5) * 1000)
  }

  play(name: string, opts?: { position?: Vector3; volume?: number; cooldown?: number }): void {
    const now = Date.now()
    const cooldown = opts?.cooldown ?? CUE_COOLDOWNS[name] ?? 0
    const last = this.lastPlayedAt.get(name) ?? 0
    if (cooldown > 0 && now - last < cooldown * 1000) return
    this.lastPlayedAt.set(name, now)
    this.playCue(name, opts?.position, opts?.volume ?? 1)
  }

  playTurretShot(type: string, position?: Vector3, volume = 1): void {
    const cue = TURRET_FIRE_CUES[type] ?? 'turret_fire'
    this.play(cue, { position, volume, cooldown: CUE_COOLDOWNS[cue] })
  }

  startMusic(name = 'battle', volume = 0.32): void {
    if (this.musicEntity) return
    const clip = MUSIC_PATHS[name]
    if (!clip) return

    const entity = engine.addEntity()
    Transform.create(entity, { position: Vector3.Zero() })
    AudioSource.create(entity, {
      audioClipUrl: clip,
      playing: true,
      loop: true,
      volume,
      global: true
    })
    this.musicEntity = entity
  }

  stopMusic(): void {
    if (!this.musicEntity) return
    engine.removeEntity(this.musicEntity)
    this.musicEntity = undefined
  }

  reset(): void {
    for (const entity of this.activeCues) {
      engine.removeEntity(entity)
    }
    this.activeCues.clear()
    this.lastPlayedAt.clear()
  }
}

export const audioManager = new AudioManager()
export const audio = audioManager