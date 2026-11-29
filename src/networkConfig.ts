/**
 * Network tuning shared by all replicated systems.
 * Intervals are deliberately low-frequency: the CRDT is used for convergence,
 * while local prediction keeps the presentation smooth.
 */
export const networkSyncConfig = {
  shieldAngleIntervalMs: 100,
  shieldCorrectionRate: 6,

  playerTurretIntervalMs: 100,
  turretVisualIntervalMs: 100,
  staleTurretStateMs: 5000,

  matchStateAdoptionGraceMs: 500,

  maxDamagePerUpdate: 5000
} as const