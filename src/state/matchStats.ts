export interface MatchStatsSnapshot {
  turretSwitches: number
  damageDealt: number
  droneKills: number
  limboTrips: number
}

class MatchStats {
  private turretSwitches = 0
  private damageDealt = 0
  private droneKills = 0
  private limboTrips = 0

  reset(): void {
    this.turretSwitches = 0
    this.damageDealt = 0
    this.droneKills = 0
    this.limboTrips = 0
  }

  onTurretSwitch(): void {
    this.turretSwitches += 1
  }

  addDamage(amount: number): void {
    if (Number.isFinite(amount) && amount > 0) this.damageDealt += amount
  }

  onDroneKill(count: number): void {
    if (count > 0) this.droneKills += count
  }

  onLimbo(): void {
    this.limboTrips += 1
  }

  snapshot(): MatchStatsSnapshot {
    return {
      turretSwitches: this.turretSwitches,
      damageDealt: this.damageDealt,
      droneKills: this.droneKills,
      limboTrips: this.limboTrips
    }
  }
}

export const matchStats = new MatchStats()