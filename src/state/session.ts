import { getPlayer, onEnterScene, onLeaveScene } from '@dcl/sdk/players'
import { defaultTuning, getDamageScale } from '../config'

export type GamePhase = 'idle' | 'running' | 'victory' | 'defeat'

class SessionManager {
  phase: GamePhase = 'idle'
  timeLeftSeconds: number = defaultTuning.sessionDurationSeconds
  sessionStartedAt: number = 0
  localPlayerId: string = 'local'
  localPlayerHealth: number = 100
  localPlayerMaxHealth: number = 100
  localPlayerDown: boolean = false
  localPlayerLimboUntil: number = 0
  lastPlayerDamageAt: number = 0
  hudWarning: string = ''
  warningUntil: number = 0

  private _players = new Set<string>()
  private _playerOrder: string[] = []
  private _limboPlayers = new Set<string>()

  constructor() {
    const local = getPlayer()
    if (local) {
      this.localPlayerId = local.userId
      this._players.add(local.userId)
      this._playerOrder.push(local.userId)
    }
    onEnterScene((player) => {
      this._players.add(player.userId)
      if (!this._playerOrder.includes(player.userId)) this._playerOrder.push(player.userId)
    })
    onLeaveScene((userId) => {
      this._players.delete(userId)
      this._playerOrder = this._playerOrder.filter((id) => id !== userId)
      this._limboPlayers.delete(userId)
    })
  }

  get playerCount(): number { return Math.max(1, this._players.size) }
  get activePlayerCount(): number { return Math.max(1, [...this._players].filter((id) => !this._limboPlayers.has(id)).length) }
  get isHost(): boolean { return this._playerOrder.length === 0 || this._playerOrder[0] === this.localPlayerId }
  get damageScale(): number { return getDamageScale(this.activePlayerCount) }

  get localPlayerInLimbo(): boolean { return this.localPlayerDown && Date.now() < this.localPlayerLimboUntil }
  get limboSecondsLeft(): number { return this.localPlayerDown ? Math.max(0, (this.localPlayerLimboUntil - Date.now()) / 1000) : 0 }

  setPlayerInLimbo(userId: string, inLimbo: boolean): void {
    if (inLimbo) this._limboPlayers.add(userId)
    else this._limboPlayers.delete(userId)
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
