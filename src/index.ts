import { engine, InputAction, inputSystem, PointerEventType } from '@dcl/sdk/ecs'
import { buildOrbitalArena } from './arenaBuilder'
import { updateVfx } from './core/vfx'
import { bossSphere } from './entities/bossSphere'
import { turretManager } from './entities/turret'
import { bossAI } from './systems/bossAI'
import { combatZone } from './systems/combatZone'
import { combatAuthority } from './systems/combatAuthority'
import { droneSystem } from './systems/droneSystem'
import { gameLoop } from './systems/gameLoop'
import { limbo } from './systems/limbo'
import { npcBotSystem } from './systems/npcBotSystem'
import { playerSync } from './systems/playerSync'
import { setupSkybox } from './systems/skybox'
import { turretSystem } from './systems/turretSystem'
import { session } from './state/session'
import { hudState, setupUi } from './ui/hud'

let debugToggleAt = 0

export function main(): void {
  session.syncLocalIdentity()
  setupSkybox()
  playerSync.init(session.localPlayerId)
  const arenaRefs = buildOrbitalArena()
  bossSphere.initFromArena(arenaRefs)
  turretManager.initFromArena(arenaRefs)
  turretSystem.bindPointerEvents()
  npcBotSystem.init()
  bossAI.init()
  setupUi()
  gameLoop.start()

  engine.addSystem(
    (dt: number) => {
      session.syncLocalIdentity()
      playerSync.refreshLocalIdentity(session.localPlayerId)
      handleDebugToggle()
      gameLoop.update(dt)
      turretSystem.update(dt)
      bossAI.update(dt)
      droneSystem.update(dt)
      npcBotSystem.update(dt)
      combatAuthority.update()
      updateVfx(dt)
      bossSphere.update(dt)
      turretManager.update(dt)
      limbo.update(dt)
      combatZone.update()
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