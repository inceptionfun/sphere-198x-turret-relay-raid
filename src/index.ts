import { engine, InputAction, inputSystem, PointerEventType } from '@dcl/sdk/ecs'
import { buildOrbitalArena } from './arenaBuilder'
import { bossSphere } from './entities/bossSphere'
import { turretManager } from './entities/turret'
import { bossAI } from './systems/bossAI'
import { droneSystem } from './systems/droneSystem'
import { gameLoop } from './systems/gameLoop'
import { limbo } from './systems/limbo'
import { npcBotSystem } from './systems/npcBotSystem'
import { playerSync } from './systems/playerSync'
import { setupSkybox } from './systems/skybox'
import { turnaroundHologram } from './systems/turnaroundHologram'
import { turretSystem } from './systems/turretSystem'
import { session } from './state/session'
import { hudState, setupUi } from './ui/hud'

let debugToggleAt = 0

export function main(): void {
  setupSkybox()
  playerSync.init(session.localPlayerId)
  const arenaRefs = buildOrbitalArena()
  bossSphere.initFromArena(arenaRefs)
  turretManager.initFromArena(arenaRefs)
  turretSystem.bindPointerEvents()
  npcBotSystem.init()
  turnaroundHologram.init()
  bossAI.init()
  setupUi()
  gameLoop.start()

  engine.addSystem(
    (dt: number) => {
      handleDebugToggle()
      gameLoop.update(dt)
      turretSystem.update(dt)
      bossAI.update(dt)
      droneSystem.update(dt)
      npcBotSystem.update(dt)
      turnaroundHologram.update(dt)
      bossSphere.update(dt)
      turretManager.update(dt)
      limbo.update(dt)
    },
    1,
    'sphere-198x-systems'
  )
}

function handleDebugToggle(): void {
  const now = Date.now()
  if (
    inputSystem.getInputCommand(InputAction.IA_ACTION_4, PointerEventType.PET_DOWN) !== null &&
    now >= debugToggleAt
  ) {
    debugToggleAt = now + 300
    hudState.debugOpen = !hudState.debugOpen
  }
}