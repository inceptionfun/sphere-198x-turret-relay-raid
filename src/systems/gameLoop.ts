import { movePlayerTo } from '~system/RestrictedActions'
import { engine, Entity, Schemas } from '@dcl/sdk/ecs'
import { syncEntity } from '@dcl/sdk/network'
import { Vector3 } from '@dcl/sdk/math'
import { SceneLayout, tuning } from '../config'
import { networkSyncConfig } from '../networkConfig'
import { audio } from '../audioManager'
import { coopBossBalancer } from '../coopBossBalancer'
import { events, NetworkEvent } from '../core/events'
import { networkBus } from '../core/networkBus'
import { raidTelemetry } from '../telemetry/raidTelemetry'
import { canEndMatch } from '../gameplay/matchLifecycle'
import { spawnCascadeExplosions, spawnFireworks } from '../core/vfx'
import { bossSphere } from '../entities/bossSphere'
import { turretManager } from '../entities/turret'
import { turretSystem } from './turretSystem'
import { bossAI } from './bossAI'
import { combatAuthority } from './combatAuthority'
import { droneSystem } from './droneSystem'
import { npcBotSystem } from './npcBotSystem'
import { playerSync } from './playerSync'
import { GamePhase, session } from '../state/session'
import { matchStats } from '../state/matchStats'

const MatchState = engine.defineComponent('sphere198x::MatchState', {
  phase: Schemas.Int,
  sessionStartedAt: Schemas.Int64,
  matchId: Schemas.Int64,
  result: Schemas.Int,
  resultReason: Schemas.String,
  endedAt: Schemas.Int64,
  timeLeft: Schemas.Float,
  bossHp: Schemas.Float,
  bossMaxHp: Schemas.Float,
  turretSwitches: Schemas.Int,
  damageDealt: Schemas.Float,
  droneKills: Schemas.Int,
  limboTrips: Schemas.Int
})

export interface MatchSummary {
  result: 'victory' | 'defeat'
  reason: string
  endedAt: number
  timeLeft: number
  bossHp: number
  bossMaxHp: number
  turretSwitches: number
  damageDealt: number
  droneKills: number
  limboTrips: number
}

enum MatchSyncIds {
  MATCH_STATE = 19802
}

function phaseToInt(phase: GamePhase): number {
  switch (phase) {
    case 'running':
      return 1
    case 'victory':
      return 2
    case 'defeat':
      return 3
    default:
      return 0
  }
}

function phaseFromInt(value: number): GamePhase | null {
  switch (value) {
    case 1:
      return 'running'
    case 2:
      return 'victory'
    case 3:
      return 'defeat'
    default:
      return null
  }
}

class GameLoop {
  private started = false
  private matchEntity!: Entity
  private lastMatchId = 0
  private hasInitializedMatch = false
  private publishEligibleAt = 0
  private networkBound = false
  private localResult: MatchSummary | null = null

  start(): void {
    if (this.started) return
    this.started = true

    this.matchEntity = engine.addEntity()
    MatchState.create(this.matchEntity, {
      phase: 0,
      sessionStartedAt: 0,
      matchId: 0,
      result: 0,
      resultReason: '',
      endedAt: 0,
      timeLeft: 0,
      bossHp: 0,
      bossMaxHp: 0,
      turretSwitches: 0,
      damageDealt: 0,
      droneKills: 0,
      limboTrips: 0
    })
    syncEntity(this.matchEntity, [MatchState.componentId], MatchSyncIds.MATCH_STATE)
    this.publishEligibleAt = Date.now() + networkSyncConfig.matchStateAdoptionGraceMs

    this.begin()
  }

  bindNetworkEvents(): void {
    if (this.networkBound) return
    this.networkBound = true

    events.bossHealthDepleted.on(() => {
      if (session.phase === 'running') this.end('victory', 'boss_defeated')
    })
    networkBus.on(NetworkEvent.AUDIO_SFX, (event) => {
      if (session.isHost) return
      const position = event.x !== undefined && event.y !== undefined && event.z !== undefined
        ? Vector3.create(event.x, event.y, event.z)
        : SceneLayout.bossPosition
      audio.playCue(event.cue, position, event.volume ?? 1)
      if (event.cue === 'victory_explosion') {
        spawnCascadeExplosions(position)
        spawnFireworks(position)
      }
    })
  }
  update(dt: number): void {
    this.syncSharedState()
    if (session.phase === 'running') audio.startMusic()
    else audio.stopMusic()
    session.clearWarningIfExpired()
    if (session.phase !== 'running') return

    const elapsed = (Date.now() - session.sessionStartedAt) / 1000
    session.timeLeftSeconds = Math.max(0, tuning.sessionDurationSeconds - elapsed * tuning.timerSpeed)

    if (session.timeLeftSeconds <= 0) {
      this.end('defeat', 'timeout')
      return
    }
  }

  restart(): void {
    if (!session.isHost) {
      session.setWarning('ONLY THE HOST CAN RESTART THE MATCH', 2)
      return
    }

    session.advanceMatchGeneration()
    this.localResult = null
    this.resetMatchLocal()
    this.clearSharedResult()
    session.phase = 'running'
    session.sessionStartedAt = Date.now()
    this.reportRoundStart()
    session.timeLeftSeconds = tuning.sessionDurationSeconds
    this.publishMatchState(Date.now())
  }

  private reportRoundStart(): void {
    const snapshot = coopBossBalancer.getSnapshot()
    raidTelemetry.send('round_start', {
      playersCount: snapshot.activeDeckPlayers,
      difficultyScale: snapshot.bossAttackIntervalScale
    })
  }
  private begin(): void {
    this.localResult = null
    session.advanceMatchGeneration()
    session.phase = 'running'
    session.sessionStartedAt = Date.now()
    this.reportRoundStart()
    session.timeLeftSeconds = tuning.sessionDurationSeconds
    if (session.isHost) this.clearSharedResult()
  }

  private publishMatchState(matchId: number): void {
    if (!this.matchEntity) return
    const state = MatchState.getMutable(this.matchEntity)
    state.phase = phaseToInt(session.phase)
    state.sessionStartedAt = session.sessionStartedAt
    state.matchId = matchId
    this.lastMatchId = matchId
    this.hasInitializedMatch = true
  }

  private clearSharedResult(): void {
    if (!this.matchEntity) return
    const state = MatchState.getMutable(this.matchEntity)
    state.result = 0
    state.resultReason = ''
    state.endedAt = 0
    state.timeLeft = 0
    state.bossHp = 0
    state.bossMaxHp = 0
    state.turretSwitches = 0
    state.damageDealt = 0
    state.droneKills = 0
    state.limboTrips = 0
  }

  private publishMatchResult(summary: MatchSummary): void {
    if (!this.matchEntity) return
    const state = MatchState.getMutable(this.matchEntity)
    state.result = summary.result === 'victory' ? 1 : 2
    state.resultReason = summary.reason
    state.endedAt = summary.endedAt
    state.timeLeft = summary.timeLeft
    state.bossHp = summary.bossHp
    state.bossMaxHp = summary.bossMaxHp
    state.turretSwitches = summary.turretSwitches
    state.damageDealt = summary.damageDealt
    state.droneKills = summary.droneKills
    state.limboTrips = summary.limboTrips
  }

  getMatchSummary(): MatchSummary | null {
    if (!this.matchEntity) return this.localResult
    const state = MatchState.get(this.matchEntity)
    if (state.result !== 0) {
      return {
        result: state.result === 1 ? 'victory' : 'defeat',
        reason: state.resultReason,
        endedAt: state.endedAt,
        timeLeft: state.timeLeft,
        bossHp: state.bossHp,
        bossMaxHp: state.bossMaxHp,
        turretSwitches: state.turretSwitches,
        damageDealt: state.damageDealt,
        droneKills: state.droneKills,
        limboTrips: state.limboTrips
      }
    }
    return this.localResult
  }

  private syncSharedState(): void {
    if (!this.matchEntity) return
    const state = MatchState.get(this.matchEntity)
    const incomingPhase = phaseFromInt(state.phase)
    const hasSharedMatch = state.matchId > 0 && state.sessionStartedAt > 0 && incomingPhase !== null

    if (hasSharedMatch) {
      if (!this.hasInitializedMatch) {
        // Late join / reconnect: adopt the running match instead of starting a
        // second local timer. This also prevents a newly elected host from
        // overwriting an already running match.
        this.lastMatchId = state.matchId
        session.sessionStartedAt = state.sessionStartedAt
        session.phase = incomingPhase
        this.hasInitializedMatch = true
        return
      }

      if (state.matchId !== this.lastMatchId) {
        // Another client started a new match while we were connected.
        this.lastMatchId = state.matchId
        this.localResult = null
        session.advanceMatchGeneration()
        this.resetMatchLocal()
        session.sessionStartedAt = state.sessionStartedAt
        session.phase = incomingPhase
        return
      }
    }

    if (session.isHost) {
      if (!this.hasInitializedMatch) {
        if (Date.now() >= this.publishEligibleAt) this.publishMatchState(Date.now())
        return
      }
      if (
        state.phase !== phaseToInt(session.phase) ||
        state.sessionStartedAt !== session.sessionStartedAt
      ) {
        this.publishMatchState(this.lastMatchId || Date.now())
      }
      return
    }

    if (!this.hasInitializedMatch) return
    if (state.sessionStartedAt !== session.sessionStartedAt) {
      session.sessionStartedAt = state.sessionStartedAt
    }
    if (incomingPhase && session.phase !== incomingPhase) {
      session.phase = incomingPhase
    }
  }
  private resetMatchLocal(): void {
    audio.reset()
    matchStats.reset()
    this.localResult = null
    combatAuthority.resetForMatch()
    bossSphere.reset()
    turretManager.reset()
    turretSystem.reset()
    bossAI.reset()
    droneSystem.reset()
    npcBotSystem.reset()
    coopBossBalancer.resetForNewMatch()
    session.localPlayerHealth = session.localPlayerMaxHealth
    session.localPlayerDown = false
    session.localPlayerLimboUntil = 0
    session.lastPlayerDamageAt = 0
    session.setPlayerInLimbo(session.localPlayerId, false)
    session.hudWarning = ''
    session.warningUntil = 0
    playerSync.setLocalLimbo(false, 0)
    playerSync.setLocalTurretState(-1, 0, false)
    void movePlayerTo({
      newRelativePosition: SceneLayout.spawnPosition,
      cameraTarget: SceneLayout.bossPosition,
      duration: 1
    })
  }

  private end(result: 'victory' | 'defeat', reason: string): void {
    if (!canEndMatch(session.phase)) return
    session.phase = result
    bossAI.cancelPendingAttacks()
    raidTelemetry.flushFireBatches()

    const stats = matchStats.snapshot()
    this.localResult = {
      result,
      reason,
      endedAt: Date.now(),
      timeLeft: session.timeLeftSeconds,
      bossHp: bossSphere.hp,
      bossMaxHp: bossSphere.maxHp,
      turretSwitches: stats.turretSwitches,
      damageDealt: stats.damageDealt,
      droneKills: stats.droneKills,
      limboTrips: stats.limboTrips
    }

    raidTelemetry.send('round_end', {
      result,
      reason,
      durationSec: Math.max(0, tuning.sessionDurationSeconds - session.timeLeftSeconds),
      finalPhase: bossSphere.phase,
      damageDealt: stats.damageDealt,
      turretSwitches: stats.turretSwitches,
      droneKills: stats.droneKills,
      limboTrips: stats.limboTrips
    })
    const bossPosition = bossSphere.getExplosionPosition()

    if (result === 'victory') {
      audio.playCue('victory_explosion', bossPosition)
      events.bossDefeated.emit({ timeLeft: session.timeLeftSeconds })
      spawnCascadeExplosions(bossPosition)
      spawnFireworks(bossPosition)
    } else {
      audio.playCue('hazard_warning', bossPosition)
    }

    if (session.isHost) {
      networkBus.emit(NetworkEvent.AUDIO_SFX, {
        cue: result === 'victory' ? 'victory_explosion' : 'hazard_warning',
        x: bossPosition.x,
        y: bossPosition.y,
        z: bossPosition.z,
        volume: 1
      })
      this.publishMatchResult(this.localResult)
      this.publishMatchState(this.lastMatchId || Date.now())
    }
  }
}

export const gameLoop = new GameLoop()