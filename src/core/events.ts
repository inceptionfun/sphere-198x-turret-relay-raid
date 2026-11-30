import { Vector3 } from '@dcl/sdk/math'

export class Emitter<T> {
  private listeners: Array<(payload: T) => void> = []
  on(cb: (payload: T) => void): void { this.listeners.push(cb) }
  emit(payload: T): void { for (const cb of this.listeners) cb(payload) }
}

export const events = {
  bossHit: new Emitter<{ damage: number; hp: number; maxHp: number; phase: number }>(),
  bossHealthDepleted: new Emitter<Record<string, never>>(),
  bossDefeated: new Emitter<{ timeLeft: number }>(),
  mortarWarning: new Emitter<{ position: Vector3; duration: number }>(),
  mortarImpact: new Emitter<{ position: Vector3 }>(),
  playerDown: new Emitter<{ playerId: string }>(),
  playerRevived: new Emitter<{ playerId: string }>()
}

/**
 * Discrete MessageBus events. Continuous state must stay in syncEntity
 * components; this channel is only for short-lived gameplay events.
 */
export const NetworkEvent = {
  TURRET_SWITCH: 'TURRET_SWITCH',
  TURRET_FIRE: 'TURRET_FIRE',
  BOSS_HIT: 'BOSS_HIT',
  BOSS_PHASE_CHANGE: 'BOSS_PHASE_CHANGE',
  ROUND_STATE_SYNC: 'ROUND_STATE_SYNC',
  AUDIO_SFX: 'AUDIO_SFX',
  HAZARD_ALERT: 'HAZARD_ALERT',
  MISSION_START: 'MISSION_START'
} as const

export type NetworkEventName = typeof NetworkEvent[keyof typeof NetworkEvent]

export interface NetworkEventMeta {
  type: NetworkEventName
  seq: number
  timestamp: number
  senderId: string
}

export interface TurretSwitchPayload {
  turretId: string
  weaponType: string
  x: number
  y: number
  z: number
}

export interface TurretFirePayload {
  turretId: string
  weaponType: string
  x: number
  y: number
  z: number
}

export interface BossHitPayload {
  target: 'shield' | 'hull'
  amount: number
  weaponType: string
  x: number
  y: number
  z: number
}

export interface BossPhaseChangePayload {
  phase: number
  weaponMode: string
}

export interface RoundStateSyncPayload {
  hp: number
  maxHp: number
  shieldHp: number
  phase: number
  status: 'waiting' | 'active' | 'victory' | 'defeat'
  timeLeft: number
  playerCount: number
}

export interface AudioSfxPayload {
  cue: string
  x?: number
  y?: number
  z?: number
  volume?: number
}

export interface HazardAlertPayload {
  kind: 'mortar' | 'laser' | 'drones'
  cue: string
  warning: string
  duration: number
  x?: number
  y?: number
  z?: number
  damage?: number
  radius?: number
}

export interface MissionStartPayload {}

export interface NetworkPayloadMap {
  TURRET_SWITCH: TurretSwitchPayload
  TURRET_FIRE: TurretFirePayload
  BOSS_HIT: BossHitPayload
  BOSS_PHASE_CHANGE: BossPhaseChangePayload
  ROUND_STATE_SYNC: RoundStateSyncPayload
  AUDIO_SFX: AudioSfxPayload
  HAZARD_ALERT: HazardAlertPayload
  MISSION_START: MissionStartPayload
}

export type NetworkPayload<K extends NetworkEventName> = NetworkPayloadMap[K]
export type NetworkEventEnvelope<K extends NetworkEventName> = NetworkPayload<K> & NetworkEventMeta & { type: K }