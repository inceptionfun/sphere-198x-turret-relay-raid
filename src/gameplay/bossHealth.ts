export interface BossDamageResult {
  hp: number
  defeatedNow: boolean
}

export function applyBossDamage(currentHp: number, damage: number): BossDamageResult {
  if (currentHp <= 0 || damage <= 0) {
    return { hp: Math.max(0, currentHp), defeatedNow: false }
  }
  const hp = Math.max(0, currentHp - damage)
  return {
    hp,
    defeatedNow: hp <= 0
  }
}

export function isBossDefeated(hp: number): boolean {
  return hp <= 0
}