import ReactEcs, { Label, ReactEcsRenderer, UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { tuning } from '../config'
import { bossSphere } from '../entities/bossSphere'
import { turretManager } from '../entities/turret'
import { session } from '../state/session'
import { gameLoop } from '../systems/gameLoop'

export const hudState = { debugOpen: false }

export function setupUi(): void {
  ReactEcsRenderer.setUiRenderer(uiComponent)
}

function fmtTime(totalSeconds: number): string {
  if (totalSeconds >= 360000) return ''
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

  return [
    <UiEntity key="hud" uiTransform={{ display: 'flex', flexDirection: 'column', positionType: 'absolute', position: { top: 12, left: 12 }, width: 300 }}>
      <Label value="SPHERE-198X: TURRET RELAY RAID" fontSize={14} color={Color4.White()} />
      <Label value={timerText} fontSize={28} color={Color4.Yellow()} />
      <Label value={`BOSS HP: ${Math.round(hpPercent)}%  PHASE ${bossSphere.phase}`} fontSize={12} color={Color4.Red()} />
      <Label value={`TURRET: ${turret.def.id}  HEAT: ${Math.round(heatPercent)}%`} fontSize={10} color={turret.overheated ? Color4.Red() : Color4.create(0, 1, 1, 1)} />
      <Label value={session.hudWarning} fontSize={12} color={Color4.Red()} />
    </UiEntity>,

    session.phase === 'victory' ? (
      <UiEntity key="victory" uiTransform={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', positionType: 'absolute', position: { top: 0, bottom: 0, left: 0, right: 0 } }} uiBackground={{ color: Color4.create(0, 0, 0, 0.6) }}>
        <Label value="MISSION ACCOMPLISHED" fontSize={40} color={Color4.Yellow()} />
        <Label value={`CLEAR TIME: ${timerText}`} fontSize={18} color={Color4.White()} />
        <UiEntity uiTransform={{ width: 180, height: 40, margin: { top: 16 } }} uiBackground={{ color: Color4.create(0.2, 0.9, 0.3, 1) }} onMouseDown={() => gameLoop.restart()}>
          <Label value="[ PLAY AGAIN ]" fontSize={12} color={Color4.Black()} />
        </UiEntity>
      </UiEntity>
    ) : null,

    session.phase === 'defeat' ? (
      <UiEntity key="defeat" uiTransform={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', positionType: 'absolute', position: { top: 0, bottom: 0, left: 0, right: 0 } }} uiBackground={{ color: Color4.create(0, 0, 0, 0.6) }}>
        <Label value="MISSION FAILED" fontSize={40} color={Color4.Red()} />
        <UiEntity uiTransform={{ width: 180, height: 40, margin: { top: 16 } }} uiBackground={{ color: Color4.create(0.2, 0.9, 0.3, 1) }} onMouseDown={() => gameLoop.restart()}>
          <Label value="[ PLAY AGAIN ]" fontSize={12} color={Color4.Black()} />
        </UiEntity>
      </UiEntity>
    ) : null,

    hudState.debugOpen ? (
      <UiEntity key="debug" uiTransform={{ display: 'flex', flexDirection: 'column', positionType: 'absolute', position: { right: 12, top: 12 }, width: 220, padding: 8 }} uiBackground={{ color: Color4.create(0, 0, 0, 0.8) }}>
        <Label value="DEBUG" fontSize={12} color={Color4.Yellow()} />
        <Label value={`HEAT RATE: ${tuning.turretHeatRatePerSec.toFixed(1)}/s`} fontSize={10} color={Color4.White()} />
        <Label value={`BOSS HP: ${tuning.bossHp}`} fontSize={10} color={Color4.White()} />
        <Label value={`MORTAR DELAY: ${tuning.mortarWarningSeconds}s`} fontSize={10} color={Color4.White()} />
        <Label value={`TIMER SPEED: ${tuning.timerSpeed}`} fontSize={10} color={Color4.White()} />
      </UiEntity>
    ) : null
  ]
}

