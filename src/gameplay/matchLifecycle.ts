/**
 * Pure match-lifecycle guards shared by the game loop and delayed attacks.
 * Session keeps the authoritative phase; these functions only validate
 * transitions and callback freshness.
 */
export function canEndMatch(phase: string): boolean {
  return phase === 'running'
}

export function canStartMatch(phase: string): boolean {
  return phase === 'idle' || phase === 'victory' || phase === 'defeat'
}

export function isScheduledCallbackCurrent(
  scheduledGeneration: number,
  currentGeneration: number,
  phase: string
): boolean {
  return scheduledGeneration === currentGeneration && phase === 'running'
}