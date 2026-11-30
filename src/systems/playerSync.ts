import { engine, Entity, Schemas } from '@dcl/sdk/ecs'
import { syncEntity } from '@dcl/sdk/network'
import { getPlayer } from '@dcl/sdk/players'
import { networkSyncConfig } from '../networkConfig'
import { raidTelemetry } from '../telemetry/raidTelemetry'

const PlayerState = engine.defineComponent('sphere198x::PlayerState', {
  playerId: Schemas.String,
  displayName: Schemas.String,
  inLimbo: Schemas.Boolean,
  limboUntil: Schemas.Int64,
  activeTurretIndex: Schemas.Int,
  turretHeat: Schemas.Float,
  turretOverheated: Schemas.Boolean,
  turretStateUpdatedAt: Schemas.Int64,
  damageTotal: Schemas.Float,
  shieldBreakRequests: Schemas.Int,
  combatStateUpdatedAt: Schemas.Int64
})

export interface PlayerVisualState {
  playerId: string
  displayName: string
  inLimbo: boolean
  limboUntil: number
  activeTurretIndex: number
  heat: number
  overheated: boolean
  updatedAt: number
}

export interface CombatRequestState {
  playerId: string
  damageTotal: number
  shieldBreakRequests: number
}
export interface TurretVisualState {
  playerId: string
  activeTurretIndex: number
  heat: number
  overheated: boolean
  updatedAt: number
}

class PlayerSync {
  private localStateEntity!: Entity
  private lastTurretSyncAt = 0
  private lastTurretIndex = -1
  private lastTurretHeat = -1
  private lastTurretOverheated = false

  init(localPlayerId: string): void {
    if (this.localStateEntity) return
    const local = getPlayer()
    this.localStateEntity = engine.addEntity()
    PlayerState.create(this.localStateEntity, {
      playerId: localPlayerId,
      displayName: local?.name || localPlayerId.slice(0, 8),
      inLimbo: false,
      limboUntil: 0,
      activeTurretIndex: -1,
      turretHeat: 0,
      turretOverheated: false,
      turretStateUpdatedAt: 0,
      damageTotal: 0,
      shieldBreakRequests: 0,
      combatStateUpdatedAt: 0
    })
    syncEntity(this.localStateEntity, [PlayerState.componentId])
  }

  setLocalLimbo(inLimbo: boolean, limboUntil = 0): void {
    if (!this.localStateEntity) return
    const state = PlayerState.getMutable(this.localStateEntity)
    state.inLimbo = inLimbo
    state.limboUntil = limboUntil
  }

  setLocalTurretState(index: number, heat: number, overheated: boolean): void {
    if (!this.localStateEntity) return

    const now = Date.now()
    const roundedHeat = Math.round(Math.max(0, heat) * 10) / 10
    const urgent = index !== this.lastTurretIndex || overheated !== this.lastTurretOverheated
    if (!urgent && now - this.lastTurretSyncAt < networkSyncConfig.playerTurretIntervalMs && roundedHeat === this.lastTurretHeat) return

    const state = PlayerState.getMutable(this.localStateEntity)
    state.activeTurretIndex = index
    state.turretHeat = roundedHeat
    state.turretOverheated = overheated
    state.turretStateUpdatedAt = now

    this.lastTurretSyncAt = now
    this.lastTurretIndex = index
    this.lastTurretHeat = roundedHeat
    this.lastTurretOverheated = overheated
  }

  refreshLocalIdentity(playerId: string): void {
    if (!this.localStateEntity || playerId === 'local') return
    const state = PlayerState.getMutable(this.localStateEntity)
    if (state.playerId !== playerId) state.playerId = playerId
    const local = getPlayer()
    if (local?.name && state.displayName !== local.name) state.displayName = local.name
  }
  reportSyncMismatch(localPhase: string, remotePhase: string, localHp: number, remoteHp: number): void {
    const hpDiff = Math.abs(localHp - remoteHp)
    if (localPhase === remotePhase && hpDiff <= 1) return
    raidTelemetry.send(
      'sync_mismatch',
      {
        localPhase,
        remotePhase,
        localHp: Number(localHp.toFixed(1)),
        remoteHp: Number(remoteHp.toFixed(1))
      },
      'sync_mismatch',
      1500
    )
  }
  queueLocalDamage(damage: number): void {
    if (!this.localStateEntity || damage <= 0) return
    const state = PlayerState.getMutable(this.localStateEntity)
    state.damageTotal += damage
    state.combatStateUpdatedAt = Date.now()
  }

  queueLocalShieldBreak(): void {
    if (!this.localStateEntity) return
    const state = PlayerState.getMutable(this.localStateEntity)
    state.shieldBreakRequests += 1
    state.combatStateUpdatedAt = Date.now()
  }

  getCombatRequests(): CombatRequestState[] {
    const requests: CombatRequestState[] = []
    for (const [entity] of engine.getEntitiesWith(PlayerState)) {
      const state = PlayerState.get(entity)
      if (!state.playerId) continue
      requests.push({
        playerId: state.playerId,
        damageTotal: state.damageTotal,
        shieldBreakRequests: state.shieldBreakRequests
      })
    }
    return requests
  }
  countPlayersInLimbo(): number {
    let count = 0
    const now = Date.now()
    for (const [entity] of engine.getEntitiesWith(PlayerState)) {
      const state = PlayerState.get(entity)
      if (state.inLimbo && state.limboUntil > now) count += 1
    }
    return count
  }

  getPlayerStates(): PlayerVisualState[] {
    const states: PlayerVisualState[] = []
    for (const [entity] of engine.getEntitiesWith(PlayerState)) {
      const state = PlayerState.get(entity)
      if (!state.playerId) continue
      states.push({
        playerId: state.playerId,
        displayName: state.displayName || state.playerId.slice(0, 8),
        inLimbo: state.inLimbo,
        limboUntil: state.limboUntil,
        activeTurretIndex: state.activeTurretIndex,
        heat: state.turretHeat,
        overheated: state.turretOverheated,
        updatedAt: state.turretStateUpdatedAt
      })
    }
    return states.sort((a, b) => a.playerId.localeCompare(b.playerId))
  }

  getTurretVisualStates(): TurretVisualState[] {
    const states: TurretVisualState[] = []
    const now = Date.now()
    for (const [entity] of engine.getEntitiesWith(PlayerState)) {
      const state = PlayerState.get(entity)
      if (state.activeTurretIndex < 0) continue
      if (now - state.turretStateUpdatedAt > networkSyncConfig.staleTurretStateMs) continue
      states.push({
        playerId: state.playerId,
        activeTurretIndex: state.activeTurretIndex,
        heat: state.turretHeat,
        overheated: state.turretOverheated,
        updatedAt: state.turretStateUpdatedAt
      })
    }
    return states
  }
}

export const playerSync = new PlayerSync()