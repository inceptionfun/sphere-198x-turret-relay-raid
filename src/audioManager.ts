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

const CUE_VOLUMES: Record<string, number> = {
  turret_fire: 1.25,
  shield_hit: 1.1,
  shield_break: 1.55,
  hull_hit: 1.2,
  overheat_alarm: 1.35,
  hazard_warning: 1.05,
  mortar_impact: 1.6,
  limbo_teleport: 1.5,
  victory_explosion: 1.8
}

const CUE_COOLDOWNS: Record<string, number> = {
  turret_fire: 0.06,
  shield_hit: 0.08,
  shield_break: 0.25,
  hull_hit: 0.08,
  overheat_alarm: 1.0,
  hazard_warning: 1.5,
  mortar_impact: 0.25,
  limbo_teleport: 0.5,
  victory_explosion: 0
}

const MUSIC_PATHS: Record<string, string> = {
  battle: 'assets/audio/battle_8bit_loop.wav'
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

  playTurretShot(type: string, position?: Vector3): void {
    this.play('turret_fire', { position, cooldown: CUE_COOLDOWNS.turret_fire })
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