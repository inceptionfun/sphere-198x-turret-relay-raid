import { engine, executeTask, PlayerIdentityData, Transform } from '@dcl/sdk/ecs'
import { onEnterScene, onLeaveScene } from '@dcl/sdk/players'

export type RaidEventType =
  | 'player_enter'
  | 'player_leave'
  | 'player_heartbeat'
  | 'turret_switch'
  | 'turret_fire_batch'
  | 'boss_hit'
  | 'boss_phase_change'
  | 'shield_break'
  | 'overheat_alarm'
  | 'limbo_teleport'
  | 'round_start'
  | 'round_end'
  | 'sync_mismatch'

export interface RaidTelemetryOptions {
  enabled: boolean
  endpoint: string
  token: string
  sceneId: string
  heartbeatIntervalMs?: number
  defaultThrottleMs?: number
}

export interface RaidPayload {
  [key: string]: string | number | boolean | null | undefined
}

class RaidTelemetryService {
  private enabled = false
  private endpoint = 'http://localhost:8080/ingest'
  private token = 'dev-token'
  private sceneId = 'sphere-198x-coop'
  private heartbeatIntervalMs = 5000
  private defaultThrottleMs = 450
  private started = false
  private heartbeatElapsedMs = 0
  private lastSentMap = new Map<string, number>()
  private fireAccumulator = new Map<string, { shots: number; weaponType: string }>()

  init(options: RaidTelemetryOptions): void {
    this.enabled = options.enabled
    this.endpoint = options.endpoint
    this.token = options.token
    this.sceneId = options.sceneId
    if (typeof options.heartbeatIntervalMs === 'number') {
      this.heartbeatIntervalMs = options.heartbeatIntervalMs
    }
    if (typeof options.defaultThrottleMs === 'number') {
      this.defaultThrottleMs = options.defaultThrottleMs
    }
    if (!this.enabled || this.started) return
    this.started = true

    onEnterScene((player) => {
      this.send('player_enter', {
        userId: player.userId,
        displayName: player.name || 'unknown'
      })
    })

    onLeaveScene((userId) => {
      this.send('player_leave', { userId })
    })

    if (this.heartbeatIntervalMs > 0) {
      engine.addSystem((dt: number) => {
        this.heartbeatElapsedMs += dt * 1000
        if (this.heartbeatElapsedMs < this.heartbeatIntervalMs) return
        this.heartbeatElapsedMs = 0
        this.flushFireBatches()
        this.sendHeartbeat()
      })
    }
  }

  recordTurretShot(turretId: string, weaponType: string): void {
    if (!this.enabled) return
    const previous = this.fireAccumulator.get(turretId)
    if (previous && previous.weaponType === weaponType) {
      previous.shots += 1
      return
    }
    if (previous) {
      this.send('turret_fire_batch', {
        turretId,
        weaponType: previous.weaponType,
        shots: previous.shots
      })
    }
    this.fireAccumulator.set(turretId, { shots: 1, weaponType })
  }

  flushFireBatches(): void {
    if (!this.enabled || this.fireAccumulator.size === 0) return
    for (const [turretId, batch] of this.fireAccumulator.entries()) {
      if (batch.shots > 0) {
        this.send('turret_fire_batch', {
          turretId,
          weaponType: batch.weaponType,
          shots: batch.shots
        })
      }
    }
    this.fireAccumulator.clear()
  }

  send(
    type: RaidEventType,
    payload: RaidPayload = {},
    throttleKey?: string,
    customThrottleMs?: number
  ): void {
    if (!this.enabled) return

    if (throttleKey) {
      const now = Date.now()
      const limit = customThrottleMs ?? this.defaultThrottleMs
      const last = this.lastSentMap.get(throttleKey) ?? 0
      if (now - last < limit) return
      this.lastSentMap.set(throttleKey, now)
    }

    const userId =
      typeof payload.userId === 'string' && payload.userId.length > 0
        ? payload.userId
        : this.getLocalUserId()

    const position =
      type === 'player_heartbeat'
        ? {
            x: toNumber(payload.x),
            y: toNumber(payload.y),
            z: toNumber(payload.z)
          }
        : undefined

    const data: Record<string, string | number | boolean | null | undefined> = { ...payload }
    delete data.userId
    if (position) {
      delete data.x
      delete data.y
      delete data.z
    }

    const body = JSON.stringify({
      type,
      userId,
      sceneId: this.sceneId,
      ts: Date.now(),
      position,
      data
    })

    const endpoint = this.endpoint
    const token = this.token
    executeTask(async () => {
      try {
        await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body
        })
      } catch {
        // Local ingest is optional; gameplay must continue if it is offline.
      }
    })
  }

  private sendHeartbeat(): void {
    const transform = Transform.getOrNull(engine.PlayerEntity)
    this.send('player_heartbeat', {
      x: transform ? Number(transform.position.x.toFixed(2)) : 0,
      y: transform ? Number(transform.position.y.toFixed(2)) : 0,
      z: transform ? Number(transform.position.z.toFixed(2)) : 0
    })
  }

  private getLocalUserId(): string {
    const identity = PlayerIdentityData.getOrNull(engine.PlayerEntity)
    return identity?.address ?? 'local-client'
  }
}

function toNumber(value: string | number | boolean | null | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

export const raidTelemetry = new RaidTelemetryService()