import ReactEcs, { Label, ReactEcsRenderer, UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { TurretDefs, tuning } from '../config'
import { bossSphere } from '../entities/bossSphere'
import { turretManager } from '../entities/turret'
import { session } from '../state/session'
import { gameLoop } from '../systems/gameLoop'
import { roundStateSync } from '../systems/roundStateSync'
import { playerSync } from '../systems/playerSync'
import { preloaderUi } from './preloader'
import { networkBus } from '../core/networkBus'

export const hudState = { debugOpen: false }

export function setupUi(): void {
  ReactEcsRenderer.setUiRenderer(uiComponent)
}

function fmtTime(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds))
  const m = Math.floor(s / 60)
  const sec = s % 60
  return `${m.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`
}

function uiComponent() {
  const timerText = fmtTime(session.timeLeftSeconds)
  const hpPercent = bossSphere.maxHp > 0 ? Math.max(0, (bossSphere.hp / bossSphere.maxHp) * 100) : 100
  const heatPercent = turretManager.getActiveHeatPercent()
  const turret = turretManager.active
  const playerHpPercent = Math.max(0, (session.localPlayerHealth / session.localPlayerMaxHealth) * 100)
  const damageFlash = Date.now() - session.lastPlayerDamageAt < 200
  const elapsed = session.sessionStartedAt > 0 ? (Date.now() - session.sessionStartedAt) / 1000 : 999
  const squad = playerSync.getPlayerStates()
  const now = Date.now()
  const netStats = networkBus.getStats()
  const roundSyncCount = roundStateSync.getReceivedCount()

  return [
    preloaderUi(),
    <UiEntity
      key="hud"
      uiTransform={{ display: 'flex', flexDirection: 'column', positionType: 'absolute', position: { top: 12, right: 12 }, width: 320 }}
    >
      <Label value="SPHERE-198X: TURRET RELAY RAID" fontSize={14} color={Color4.White()} />
      <Label value={timerText} fontSize={30} color={Color4.Yellow()} />
      <Label value={`PLAYER HP ${Math.round(playerHpPercent)}%`} fontSize={10} color={playerHpPercent < 30 ? Color4.Red() : Color4.create(0, 1, 1, 1)} />
      <UiEntity uiTransform={{ width: 300, height: 6, margin: { top: 4 } }} uiBackground={{ color: Color4.create(0.15, 0.15, 0.15, 1) }}>
        <UiEntity uiTransform={{ width: `${playerHpPercent}%`, height: '100%' }} uiBackground={{ color: playerHpPercent < 30 ? Color4.Red() : Color4.Green() }} />
      </UiEntity>
      <UiEntity uiTransform={{ width: 300, height: 10, margin: { top: 4 } }} uiBackground={{ color: Color4.create(0.15, 0.15, 0.15, 1) }}>
        <UiEntity uiTransform={{ width: `${hpPercent}%`, height: '100%' }} uiBackground={{ color: Color4.Red() }} />
      </UiEntity>
      <Label value={`BOSS HP ${Math.round(hpPercent)}%  PHASE ${bossSphere.phase}`} fontSize={11} color={Color4.Red()} />
      {squad.length > 1 ? (
        <UiEntity
          key="squad"
          uiTransform={{ display: 'flex', flexDirection: 'column', margin: { top: 6 }, padding: 4 }}
          uiBackground={{ color: Color4.create(0, 0, 0, 0.45) }}
        >
          <Label value={`SQUAD ${squad.length}`} fontSize={10} color={Color4.Yellow()} />
          {squad.map((member) => {
            const isLocal = member.playerId === session.localPlayerId
            const inLimbo = member.inLimbo && member.limboUntil > now
            const turret = member.activeTurretIndex >= 0 ? TurretDefs[member.activeTurretIndex] : undefined
            const status = inLimbo
              ? `LIMBO ${Math.ceil((member.limboUntil - now) / 1000)}s`
              : turret
                ? `TURRET ${turret.id} ${Math.round(member.heat)}%`
                : 'IDLE'
            return (
              <Label
                key={member.playerId}
                value={`${isLocal ? '> ' : ''}${member.displayName}  ${status}`}
                fontSize={9}
                color={inLimbo ? Color4.Red() : member.overheated ? Color4.Yellow() : Color4.White()}
              />
            )
          })}
        </UiEntity>
      ) : null}
      <Label value={`TURRET: ${turret ? turret.def.id : '---'}  HEAT ${Math.round(heatPercent)}%`} fontSize={10} color={turret && turret.overheated ? Color4.Red() : Color4.create(0, 1, 1, 1)} />
      <UiEntity uiTransform={{ width: 300, height: 6, margin: { top: 4 } }} uiBackground={{ color: Color4.create(0.15, 0.15, 0.15, 1) }}>
        <UiEntity uiTransform={{ width: `${heatPercent}%`, height: '100%' }} uiBackground={{ color: heatPercent > 80 ? Color4.Red() : Color4.Yellow() }} />
      </UiEntity>
      {session.localPlayerDown ? (
        <Label value={`LIMBO PENALTY: ${Math.ceil(session.limboSecondsLeft)}s`} fontSize={14} color={Color4.Red()} />
      ) : null}
      <Label value={session.hudWarning} fontSize={12} color={Color4.Red()} />
      {elapsed < 3 ? (
        <Label value="CLICK OR PRESS E ON A TURRET TO FIRE" fontSize={11} color={Color4.White()} />
      ) : null}
    </UiEntity>,

    damageFlash ? (
      <UiEntity
        key="damageFlash"
        uiTransform={{ positionType: 'absolute', position: { top: 0, bottom: 0, left: 0, right: 0 } }}
        uiBackground={{ color: Color4.create(1, 0, 0, 0.18) }}
      />
    ) : null,

    session.phase === 'victory' ? (
      <UiEntity
        key="victory"
        uiTransform={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', positionType: 'absolute', position: { top: 0, bottom: 0, left: 0, right: 0 } }}
        uiBackground={{ color: Color4.create(0, 0, 0, 0.6) }}
      >
        <Label value="MISSION ACCOMPLISHED" fontSize={40} color={Color4.Yellow()} />
        <Label value={`CLEAR TIME: ${timerText}`} fontSize={18} color={Color4.White()} />
        <UiEntity uiTransform={{ width: 180, height: 40, margin: { top: 16 } }} uiBackground={{ color: Color4.create(0.2, 0.9, 0.3, 1) }} onMouseDown={() => gameLoop.restart()}>
          <Label value={session.isHost ? '[ PLAY AGAIN ]' : '[ WAITING FOR HOST ]'} fontSize={12} color={Color4.Black()} />
        </UiEntity>
      </UiEntity>
    ) : null,

    session.phase === 'defeat' ? (
      <UiEntity
        key="defeat"
        uiTransform={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', positionType: 'absolute', position: { top: 0, bottom: 0, left: 0, right: 0 } }}
        uiBackground={{ color: Color4.create(0, 0, 0, 0.6) }}
      >
        <Label value="MISSION FAILED" fontSize={40} color={Color4.Red()} />
        <UiEntity uiTransform={{ width: 180, height: 40, margin: { top: 16 } }} uiBackground={{ color: Color4.create(0.2, 0.9, 0.3, 1) }} onMouseDown={() => gameLoop.restart()}>
          <Label value={session.isHost ? '[ PLAY AGAIN ]' : '[ WAITING FOR HOST ]'} fontSize={12} color={Color4.Black()} />
        </UiEntity>
      </UiEntity>
    ) : null,

    hudState.debugOpen ? (
      <UiEntity
        key="debug"
        uiTransform={{ display: 'flex', flexDirection: 'column', positionType: 'absolute', position: { left: 12, top: 12 }, width: 240, padding: 8 }}
        uiBackground={{ color: Color4.create(0, 0, 0, 0.8) }}
      >
        <Label value="DEBUG TUNING" fontSize={12} color={Color4.Yellow()} />
        <Label value={`SYNC: ${session.isHost ? 'HOST' : 'CLIENT'}  HOST ${session.hostPlayerId.slice(-6)} SHIELD ${Math.round(bossSphere.shieldAngle)} DEG`} fontSize={10} color={Color4.White()} />
        <Label value={`NET TX ${netStats.sent} RX ${netStats.received} DROP ${netStats.rejected} THR ${netStats.throttled} SEQ ${netStats.lastSeq} ROUND ${roundSyncCount}`} fontSize={9} color={Color4.create(0.6, 0.9, 1, 1)} />
        <UiEntity uiTransform={{ display: 'flex', flexDirection: 'row', justifyContent: 'space-between' }}>
          <Label value={`HEAT RATE ${tuning.turretHeatRatePerSec.toFixed(1)}/s`} fontSize={10} color={Color4.White()} />
          <UiEntity uiTransform={{ width: 60, height: 18 }} uiBackground={{ color: Color4.Gray() }} onMouseDown={() => { tuning.turretHeatRatePerSec = Math.max(5, tuning.turretHeatRatePerSec - 2) }}>
            <Label value="DOWN" fontSize={9} color={Color4.Black()} />
          </UiEntity>
          <UiEntity uiTransform={{ width: 60, height: 18 }} uiBackground={{ color: Color4.Gray() }} onMouseDown={() => { tuning.turretHeatRatePerSec = Math.min(60, tuning.turretHeatRatePerSec + 2) }}>
            <Label value="UP" fontSize={9} color={Color4.Black()} />
          </UiEntity>
        </UiEntity>
        <UiEntity uiTransform={{ display: 'flex', flexDirection: 'row', justifyContent: 'space-between' }}>
          <Label value={`BOSS HP ${tuning.bossHp}`} fontSize={10} color={Color4.White()} />
          <UiEntity uiTransform={{ width: 60, height: 18 }} uiBackground={{ color: Color4.Gray() }} onMouseDown={() => { tuning.bossHp = Math.max(1000, tuning.bossHp - 500) }}>
            <Label value="DOWN" fontSize={9} color={Color4.Black()} />
          </UiEntity>
          <UiEntity uiTransform={{ width: 60, height: 18 }} uiBackground={{ color: Color4.Gray() }} onMouseDown={() => { tuning.bossHp = Math.min(12000, tuning.bossHp + 500) }}>
            <Label value="UP" fontSize={9} color={Color4.Black()} />
          </UiEntity>
        </UiEntity>
        <UiEntity uiTransform={{ display: 'flex', flexDirection: 'row', justifyContent: 'space-between' }}>
          <Label value={`MORTAR DELAY ${tuning.mortarWarningSeconds.toFixed(1)}s`} fontSize={10} color={Color4.White()} />
          <UiEntity uiTransform={{ width: 60, height: 18 }} uiBackground={{ color: Color4.Gray() }} onMouseDown={() => { tuning.mortarWarningSeconds = Math.max(0.5, tuning.mortarWarningSeconds - 0.2) }}>
            <Label value="DOWN" fontSize={9} color={Color4.Black()} />
          </UiEntity>
          <UiEntity uiTransform={{ width: 60, height: 18 }} uiBackground={{ color: Color4.Gray() }} onMouseDown={() => { tuning.mortarWarningSeconds = Math.min(5, tuning.mortarWarningSeconds + 0.2) }}>
            <Label value="UP" fontSize={9} color={Color4.Black()} />
          </UiEntity>
        </UiEntity>
        <UiEntity uiTransform={{ display: 'flex', flexDirection: 'row', justifyContent: 'space-between' }}>
          <Label value={`TIMER SPEED ${tuning.timerSpeed.toFixed(1)}`} fontSize={10} color={Color4.White()} />
          <UiEntity uiTransform={{ width: 60, height: 18 }} uiBackground={{ color: Color4.Gray() }} onMouseDown={() => { tuning.timerSpeed = Math.max(0.25, tuning.timerSpeed - 0.25) }}>
            <Label value="DOWN" fontSize={9} color={Color4.Black()} />
          </UiEntity>
          <UiEntity uiTransform={{ width: 60, height: 18 }} uiBackground={{ color: Color4.Gray() }} onMouseDown={() => { tuning.timerSpeed = Math.min(4, tuning.timerSpeed + 0.25) }}>
            <Label value="UP" fontSize={9} color={Color4.Black()} />
          </UiEntity>
        </UiEntity>
      </UiEntity>
    ) : null
  ]
}