/**
 * Pure co-op scaling formulas. NPC test bots are intentionally excluded from
 * the player count by the caller.
 */
export function normalizePlayerCount(playerCount: number): number {
  return Math.max(1, Math.floor(playerCount))
}

export function getCoopDamageMultiplier(playerCount: number, jipScale = 0.6): number {
  const n = normalizePlayerCount(playerCount)
  return 1 / (1 + jipScale * (n - 1))
}

export function getBossAttackIntervalScale(playerCount: number, step = 0.08, min = 0.72): number {
  const n = normalizePlayerCount(playerCount)
  return Math.max(min, 1 - step * (n - 1))
}

export function getBossEffectiveHpScale(playerCount: number, growth = 0.6): number {
  const n = normalizePlayerCount(playerCount)
  return 1 + growth * (n - 1)
}

export function getScaledBossMaxHp(baseHp: number, playerCount: number, growth = 0.6): number {
  return baseHp * getBossEffectiveHpScale(playerCount, growth)
}