import { engine, InputAction, inputSystem, PointerEventType } from '@dcl/sdk/ecs'
import { audio } from './audioManager'
import { TELEMETRY_CONFIG } from './networkConfig'
import { raidTelemetry } from './telemetry/raidTelemetry'
import { buildOrbitalArena } from './arenaBuilder'
import { updateVfx } from './core/vfx'
import { bossSphere } from './entities/bossSphere'
import { turretManager } from './entities/turret'
import { bossAI } from './systems/bossAI'
import { updateCameraMode } from './systems/cameraMode'
import { combatZone } from './systems/combatZone'
import { combatAuthority } from './systems/combatAuthority'
import { droneSystem } from './systems/droneSystem'
import { gameLoop } from './systems/gameLoop'
import { limbo } from './systems/limbo'
import { missionStartSystem } from './systems/missionStart'
import { npcBotSystem } from './systems/npcBotSystem'
import { playerSync } from './systems/playerSync'
import { roundStateSync } from './systems/roundStateSync'
import { setupSkybox } from './systems/skybox'
import { turretSystem } from './systems/turretSystem'
import { session } from './state/session'
import { hudState, setupUi } from './ui/hud'
import { startPreloader, updatePreloader } from './ui/preloader'

let debugToggleAt = 0

export function main(): void {
  session.syncLocalIdentity()
  raidTelemetry.init(TELEMETRY_CONFIG)
  setupSkybox()
  playerSync.init(session.localPlayerId)
  const arenaRefs = buildOrbitalArena()
  bossSphere.initFromArena(arenaRefs)
  turretManager.initFromArena(arenaRefs)
  turretSystem.bindPointerEvents()
  turretSystem.bindNetworkEvents()
  bossSphere.bindNetworkEvents()
  roundStateSync.init()
  audio.startMusic()
  npcBotSystem.init()
  bossAI.init()
  bossAI.bindNetworkEvents()
  gameLoop.bindNetworkEvents()
  startPreloader()
  setupUi()
  missionStartSystem.init()
  gameLoop.start()

  engine.addSystem(
    (dt: number) => {
      session.syncLocalIdentity()
      updateCameraMode()
      playerSync.refreshLocalIdentity(session.localPlayerId)
      handleDebugToggle()
      gameLoop.update(dt)
      roundStateSync.update()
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
      updatePreloader(dt)
      missionStartSystem.update()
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