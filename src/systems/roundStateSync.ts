import { onEnterScene } from '@dcl/sdk/players'
import { tuning } from '../config'
import { NetworkEvent } from '../core/events'
import { networkBus } from '../core/networkBus'
import { bossSphere } from '../entities/bossSphere'
import { networkSyncConfig } from '../networkConfig'
import { session } from '../state/session'
import { playerSync } from './playerSync'

class RoundStateSync {
  private nextBroadcastAt = 0
  private lastReceivedAt = 0
  private receivedCount = 0

  init(): void {
    networkBus.on(NetworkEvent.ROUND_STATE_SYNC, (payload) => {
      this.applyRemoteSnapshot(payload)
    })

    onEnterScene(() => {
      if (session.isHost) {
        // Send a fresh snapshot as soon as another player enters the scene.
        this.nextBroadcastAt = 0
        this.broadcast()
      }
    })
  }

  update(): void {
    if (!session.isHost || session.phase !== 'running') return
    const now = Date.now()
    if (now < this.nextBroadcastAt) return
    this.nextBroadcastAt = now + networkSyncConfig.eventBus.roundStateIntervalMs
    this.broadcast()
  }

  getLastReceivedAt(): number {
    return this.lastReceivedAt
  }

  getReceivedCount(): number {
    return this.receivedCount
  }

  private broadcast(): void {
    const snapshot = bossSphere.getSnapshot()
    networkBus.emit(NetworkEvent.ROUND_STATE_SYNC, {
      hp: snapshot.hp,
      maxHp: snapshot.maxHp,
      shieldHp: snapshot.shieldHp,
      phase: snapshot.phase,
      status: this.status(),
      timeLeft: session.timeLeftSeconds,
      playerCount: session.activePlayerCount
    })
  }

  private applyRemoteSnapshot(payload: {
    hp: number
    maxHp: number
    shieldHp: number
    phase: number
    status: 'waiting' | 'active' | 'victory' | 'defeat'
    timeLeft: number
    playerCount: number
  }): void {
    this.lastReceivedAt = Date.now()
    this.receivedCount += 1

    if (!session.isHost) {
      const remotePhase = payload.status === 'active' ? 'running' : payload.status
      playerSync.reportSyncMismatch(session.phase, remotePhase, bossSphere.hp, payload.hp)
    }

    if (session.isHost || session.phase !== 'running') return
    if (!Number.isFinite(payload.timeLeft)) return

    const elapsedFromSnapshot = Math.max(0, tuning.sessionDurationSeconds - payload.timeLeft)
    const correctedStart = Date.now() - elapsedFromSnapshot * 1000
    if (Math.abs(correctedStart - session.sessionStartedAt) > 1500) {
      session.sessionStartedAt = correctedStart
    }
    session.timeLeftSeconds = Math.max(0, Math.min(tuning.sessionDurationSeconds, payload.timeLeft))
  }

  private status(): 'waiting' | 'active' | 'victory' | 'defeat' {
    if (session.phase === 'idle') return 'waiting'
    if (session.phase === 'running') return 'active'
    return session.phase
  }
}

export const roundStateSync = new RoundStateSync()