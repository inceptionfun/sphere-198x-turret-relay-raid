import { Vector3 } from '@dcl/sdk/math'

export class Emitter<T> {
  private listeners: Array<(payload: T) => void> = []
  on(cb: (payload: T) => void): void { this.listeners.push(cb) }
  emit(payload: T): void { for (const cb of this.listeners) cb(payload) }
}

export const events = {
  bossHit: new Emitter<{ damage: number; hp: number; maxHp: number; phase: number }>(),
  bossDefeated: new Emitter<{ timeLeft: number }>(),
  mortarWarning: new Emitter<{ position: Vector3; duration: number }>(),
  mortarImpact: new Emitter<{ position: Vector3 }>(),
  playerDown: new Emitter<{ playerId: string }>(),
  playerRevived: new Emitter<{ playerId: string }>()
}

