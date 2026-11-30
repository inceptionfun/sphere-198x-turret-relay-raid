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

  maxDamagePerUpdate: 5000,

  eventBus: {
    turretFireIntervalMs: 75,
    turretSwitchIntervalMs: 150,
    bossHitIntervalMs: 50,
    bossPhaseIntervalMs: 250,
    audioSfxIntervalMs: 100,
    hazardAlertIntervalMs: 200,
    roundStateIntervalMs: 1000,
    maxEventsPerSecond: 40,
    dedupeWindowMs: 60000
  }
} as const

export const TELEMETRY_CONFIG = {
  enabled: true,
  endpoint: 'http://localhost:8080/ingest',
  token: 'dev-token',
  sceneId: 'sphere-198x-turret-relay-raid',
  heartbeatIntervalMs: 5000,
  defaultThrottleMs: 450
} as const
