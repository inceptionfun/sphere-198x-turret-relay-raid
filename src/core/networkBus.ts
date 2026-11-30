import { MessageBus } from '@dcl/sdk/message-bus'
import { networkSyncConfig } from '../networkConfig'
import { session } from '../state/session'
import {
  NetworkEvent,
  NetworkEventEnvelope,
  NetworkEventName,
  NetworkPayloadMap
} from './events'

type Listener = (payload: any, sender: string) => void

const EVENT_COOLDOWNS: Record<NetworkEventName, number> = {
  TURRET_SWITCH: networkSyncConfig.eventBus.turretSwitchIntervalMs,
  TURRET_FIRE: networkSyncConfig.eventBus.turretFireIntervalMs,
  BOSS_HIT: networkSyncConfig.eventBus.bossHitIntervalMs,
  BOSS_PHASE_CHANGE: networkSyncConfig.eventBus.bossPhaseIntervalMs,
  ROUND_STATE_SYNC: 0,
  AUDIO_SFX: networkSyncConfig.eventBus.audioSfxIntervalMs,
  HAZARD_ALERT: networkSyncConfig.eventBus.hazardAlertIntervalMs,
  MISSION_START: 0
}

interface NetworkBusStats {
  sent: number
  received: number
  rejected: number
  throttled: number
  lastSeq: number
}

/**
 * Thin typed wrapper around the SDK 7 MessageBus.
 *
 * Responsibilities:
 * - attach seq/timestamp/senderId to every payload;
 * - drop local echoes;
 * - dedupe repeated packets per sender;
 * - throttle high-frequency gameplay events;
 * - keep debug counters for the HUD.
 */
class NetworkBus {
  private bus = new MessageBus()
  private sequence = 0
  private lastSentAt = new Map<string, number>()
  private listeners = new Map<NetworkEventName, Set<Listener>>()
  private seen = new Map<string, number>()
  private sentThisSecond = 0
  private secondWindowStart = 0
  private stats: NetworkBusStats = {
    sent: 0,
    received: 0,
    rejected: 0,
    throttled: 0,
    lastSeq: 0
  }

  constructor() {
    for (const type of Object.values(NetworkEvent) as NetworkEventName[]) {
      this.bus.on(type, (payload: any, sender: string) => this.receive(type, payload, sender))
    }
  }

  emit<K extends NetworkEventName>(type: K, payload: NetworkPayloadMap[K]): void {
    const now = Date.now()
    const throttleKey = `${type}:${(payload as any).turretId ?? 'global'}`
    const cooldown = EVENT_COOLDOWNS[type] ?? 0
    const lastSent = this.lastSentAt.get(throttleKey) ?? 0
    if (cooldown > 0 && now - lastSent < cooldown) {
      this.stats.throttled += 1
      return
    }

    if (now - this.secondWindowStart >= 1000) {
      this.secondWindowStart = now
      this.sentThisSecond = 0
    }
    if (this.sentThisSecond >= networkSyncConfig.eventBus.maxEventsPerSecond) {
      this.stats.throttled += 1
      return
    }

    const envelope = {
      ...(payload as object),
      type,
      seq: ++this.sequence,
      timestamp: now,
      senderId: session.localPlayerId
    } as unknown as NetworkEventEnvelope<K>

    this.bus.emit(type, envelope as unknown as Record<string, any>)
    this.lastSentAt.set(throttleKey, now)
    this.sentThisSecond += 1
    this.stats.sent += 1
    this.stats.lastSeq = this.sequence
  }

  on<K extends NetworkEventName>(
    type: K,
    callback: (payload: NetworkEventEnvelope<K>, sender: string) => void
  ): void {
    let listeners = this.listeners.get(type)
    if (!listeners) {
      listeners = new Set<Listener>()
      this.listeners.set(type, listeners)
    }
    listeners.add(callback as Listener)
  }

  getStats(): Readonly<NetworkBusStats> {
    return { ...this.stats }
  }

  private receive(type: NetworkEventName, payload: any, sender: string): void {
    if (sender === 'self') return
    if (!payload || typeof payload !== 'object') {
      this.stats.rejected += 1
      return
    }
    if (payload.senderId === session.localPlayerId) return
    if (payload.type && payload.type !== type) {
      this.stats.rejected += 1
      return
    }

    const seq = Number(payload.seq)
    if (!Number.isFinite(seq) || seq <= 0) {
      this.stats.rejected += 1
      return
    }

    const now = Date.now()
    const senderKey = String(payload.senderId || sender || 'unknown')
    const dedupeKey = `${senderKey}:${seq}`
    if (this.seen.has(dedupeKey)) {
      this.stats.rejected += 1
      return
    }
    this.seen.set(dedupeKey, now)
    this.pruneSeen(now)

    this.stats.received += 1
    this.stats.lastSeq = Math.max(this.stats.lastSeq, seq)

    const listeners = this.listeners.get(type)
    if (!listeners) return
    for (const listener of listeners) {
      try {
        listener(payload, sender)
      } catch (error) {
        console.error(`[networkBus] listener failed for ${type}`, error)
      }
    }
  }

  private pruneSeen(now: number): void {
    if (this.seen.size <= 4096) return
    const cutoff = now - networkSyncConfig.eventBus.dedupeWindowMs
    for (const [key, timestamp] of this.seen.entries()) {
      if (timestamp < cutoff) this.seen.delete(key)
    }
    if (this.seen.size > 4096) {
      let removed = 0
      for (const key of this.seen.keys()) {
        this.seen.delete(key)
        removed += 1
        if (removed >= 1024) break
      }
    }
  }
}

export const networkBus = new NetworkBus()