import { engine, PlayerIdentityData } from '@dcl/sdk/ecs'
import { getPlayer, onEnterScene, onLeaveScene } from '@dcl/sdk/players'
import { defaultTuning, GAME_CONFIG, getDamageScale } from '../config'

export type GamePhase = 'idle' | 'running' | 'victory' | 'defeat'

class SessionManager {
  phase: GamePhase = 'idle'
  timeLeftSeconds: number = defaultTuning.sessionDurationSeconds
  sessionStartedAt: number = 0
  localPlayerId: string = 'local'
  localPlayerHealth: number = GAME_CONFIG.player.maxHealth
  localPlayerMaxHealth: number = GAME_CONFIG.player.maxHealth
  localPlayerDown: boolean = false
  localPlayerLimboUntil: number = 0
  lastPlayerDamageAt: number = 0
  hudWarning: string = ''
  warningUntil: number = 0
  matchGeneration: number = 0

  private _players = new Set<string>()
  private _limboPlayers = new Set<string>()

  constructor() {
    const local = getPlayer()
    if (local) {
      this.localPlayerId = local.userId
      this._players.add(local.userId)
    }
    onEnterScene((player) => {
      this._players.add(player.userId)
    })
    onLeaveScene((userId) => {
      this._players.delete(userId)
      this._limboPlayers.delete(userId)
    })
  }

  syncLocalIdentity(): void {
    const local = getPlayer()
    const sceneIdentity = PlayerIdentityData.getOrNull(engine.PlayerEntity)
    const resolved = local?.userId || sceneIdentity?.address
    if (!resolved || resolved === 'local') return
    this.localPlayerId = resolved
    this._players.add(resolved)
  }

  get knownPlayerIds(): string[] {
    const ids = new Set<string>(this._players)
    for (const [entity] of engine.getEntitiesWith(PlayerIdentityData)) {
      const address = PlayerIdentityData.get(entity).address
      if (address) ids.add(address)
    }
    if (this.localPlayerId !== 'local') ids.add(this.localPlayerId)
    return [...ids].sort()
  }

  get playerCount(): number { return Math.max(1, this._players.size) }
  get activePlayerCount(): number { return Math.max(1, [...this._players].filter((id) => !this._limboPlayers.has(id)).length) }

  /**
   * Every client must agree on a single writer for shared simulation state.
   * The lexicographically smallest user id is deterministic across clients.
   */
  get hostPlayerId(): string {
    const ids = this.knownPlayerIds
    return ids.length > 0 ? ids[0] : this.localPlayerId
  }

  get isHost(): boolean { return this.hostPlayerId === this.localPlayerId }
  get damageScale(): number { return getDamageScale(this.activePlayerCount) }

  get localPlayerInLimbo(): boolean { return this.localPlayerDown && Date.now() < this.localPlayerLimboUntil }
  get limboSecondsLeft(): number { return this.localPlayerDown ? Math.max(0, (this.localPlayerLimboUntil - Date.now()) / 1000) : 0 }

  setPlayerInLimbo(userId: string, inLimbo: boolean): void {
    if (inLimbo) this._limboPlayers.add(userId)
    else this._limboPlayers.delete(userId)
  }

  advanceMatchGeneration(): number {
    this.matchGeneration += 1
    return this.matchGeneration
  }
  setWarning(text: string, durationSeconds: number): void {
    this.hudWarning = text
    this.warningUntil = Date.now() + durationSeconds * 1000
  }

  clearWarningIfExpired(): void {
    if (this.hudWarning && Date.now() >= this.warningUntil) this.hudWarning = ''
  }
}

export const session = new SessionManager()