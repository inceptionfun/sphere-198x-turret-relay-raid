import { engine, PlayerIdentityData, Transform } from '@dcl/sdk/ecs'
import { ARENA_CENTER } from './arenaBuilder'
import { playerSync } from './systems/playerSync'
import { getBossAttackIntervalScale, getBossEffectiveHpScale, getCoopDamageMultiplier } from './gameplay/coopScaling'

export interface PlayerDeckMember {
  id: string
  inLimbo: boolean
  limboRemaining: number
  lastSeenSec: number
}

export interface CoopBalanceSnapshot {
  totalTrackedPlayers: number
  activeDeckPlayers: number
  limboPlayersCount: number
  damageMultiplier: number
  bossEffectiveHpScale: number
  bossAttackIntervalScale: number
}

export class CoopBossBalancer {
  private members: Map<string, PlayerDeckMember> = new Map()
  private elapsedSec = 0
  private npcBotActive = false
  private readonly deckCheckRadius = 22.0
  private readonly stalePlayerTimeoutSec = 12.0

  public setNpcBotActive(active: boolean): void {
    this.npcBotActive = active
  }

  constructor() {
    this.upsertPlayer('local-player', false, 0)

    engine.addSystem((dt: number) => {
      this.elapsedSec += dt
      this.updateLimboTimersAndLocalPlayer(dt)
      this.pruneInactivePlayers()
    })
  }

  public upsertPlayer(id: string, inLimbo: boolean, limboRemaining = 0): void {
    const existing = this.members.get(id)
    if (existing) {
      existing.inLimbo = inLimbo
      existing.limboRemaining = Math.max(0, limboRemaining)
      existing.lastSeenSec = this.elapsedSec
      return
    }

    this.members.set(id, {
      id,
      inLimbo,
      limboRemaining: Math.max(0, limboRemaining),
      lastSeenSec: this.elapsedSec
    })
  }

  public sendPlayerToLimbo(id: string, durationSec = 60.0): void {
    this.upsertPlayer(id, true, durationSec)
  }

  public releasePlayerFromLimbo(id: string): void {
    this.upsertPlayer(id, false, 0)
  }

  public removePlayer(id: string): void {
    if (id === 'local-player') return
    this.members.delete(id)
  }

  private updateLimboTimersAndLocalPlayer(dt: number): void {
    const localTransform = Transform.getOrNull(engine.PlayerEntity)
    const localMember = this.members.get('local-player')

    if (localMember) {
      localMember.lastSeenSec = this.elapsedSec

      if (localMember.inLimbo) {
        localMember.limboRemaining = Math.max(0, localMember.limboRemaining - dt)
        if (localMember.limboRemaining <= 0) {
          localMember.inLimbo = false
        }
      } else if (localTransform) {
        const horizDist = Math.hypot(
          localTransform.position.x - ARENA_CENTER.x,
          localTransform.position.z - ARENA_CENTER.z
        )
        if (horizDist > this.deckCheckRadius && localTransform.position.y < 10) {
          localMember.lastSeenSec = this.elapsedSec - this.stalePlayerTimeoutSec + 1
        }
      }
    }

    for (const [id, member] of this.members.entries()) {
      if (id === 'local-player') continue
      if (member.inLimbo && member.limboRemaining > 0) {
        member.limboRemaining = Math.max(0, member.limboRemaining - dt)
        if (member.limboRemaining <= 0) {
          member.inLimbo = false
        }
      }
    }
  }

  private pruneInactivePlayers(): void {
    for (const [id, member] of this.members.entries()) {
      if (id === 'local-player') continue
      if (this.elapsedSec - member.lastSeenSec > this.stalePlayerTimeoutSec) {
        this.members.delete(id)
      }
    }
  }

  public getActiveDeckPlayersCount(): number {
    let humans = 0
    for (const _ of engine.getEntitiesWith(PlayerIdentityData)) {
      humans += 1
    }

    const limboCount = playerSync.countPlayersInLimbo()
    // The NPC relay bot is a test helper and must not affect difficulty scaling.
    const active = humans - limboCount
    return Math.max(1, active)
  }

  public getDamageMultiplier(): number {
    return getCoopDamageMultiplier(this.getActiveDeckPlayersCount())
  }

  public getSnapshot(): CoopBalanceSnapshot {
    const activeDeckPlayers = this.getActiveDeckPlayersCount()
    let limboPlayersCount = 0
    for (const member of this.members.values()) {
      if (member.inLimbo) {
        limboPlayersCount += 1
      }
    }

    const bossAttackIntervalScale = getBossAttackIntervalScale(activeDeckPlayers)

    return {
      totalTrackedPlayers: this.members.size,
      activeDeckPlayers,
      limboPlayersCount,
      damageMultiplier: this.getDamageMultiplier(),
      bossEffectiveHpScale: getBossEffectiveHpScale(activeDeckPlayers),
      bossAttackIntervalScale
    }
  }

  public resetForNewMatch(): void {
    for (const member of this.members.values()) {
      member.inLimbo = false
      member.limboRemaining = 0
      member.lastSeenSec = this.elapsedSec
    }
  }
}

export const coopBossBalancer = new CoopBossBalancer()