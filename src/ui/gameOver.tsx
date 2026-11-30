import ReactEcs, { Label, UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { session } from '../state/session'
import { gameLoop } from '../systems/gameLoop'

function fmtTime(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds))
  const m = Math.floor(s / 60)
  return `${m.toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`
}

function reasonText(reason: string | undefined, victory: boolean): string {
  if (victory || reason === 'boss_defeated') return 'THE CORE LEVIATHAN HAS BEEN DESTROYED'
  if (reason === 'timeout') return 'THE 5-MINUTE WINDOW EXPIRED'
  if (reason === 'all_players_down') return 'THE ENTIRE SQUAD WAS LOST TO LIMBO'
  return 'THE ORBITAL DECK HAS FALLEN'
}

export function gameOverUi(): ReactEcs.JSX.Element | null {
  if (session.phase !== 'victory' && session.phase !== 'defeat') return null

  const victory = session.phase === 'victory'
  const summary = gameLoop.getMatchSummary()
  const bossHpPercent = summary && summary.bossMaxHp > 0
    ? Math.max(0, Math.round((summary.bossHp / summary.bossMaxHp) * 100))
    : 0
  const accent = victory ? Color4.Yellow() : Color4.Red()
  const white = Color4.White()
  const muted = Color4.create(0.62, 0.72, 0.82, 1)

  return (
    <UiEntity
      key="gameOver"
      uiTransform={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        positionType: 'absolute',
        position: { top: 0, right: 0, bottom: 0, left: 0 }
      }}
      uiBackground={{ color: Color4.create(0, 0, 0, 0.72) }}
      onMouseDown={() => {}}
    >
      <UiEntity
        uiTransform={{
          width: '56%',
          minWidth: 440,
          maxWidth: 760,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          padding: 24,
          borderRadius: 12
        }}
        uiBackground={{ color: Color4.create(0.015, 0.03, 0.055, 0.96) }}
      >
        <Label
          value={victory ? 'MISSION ACCOMPLISHED' : 'MISSION FAILED'}
          fontSize={34}
          color={accent}
        />
        <Label
          value={reasonText(summary?.reason, victory)}
          fontSize={12}
          color={white}
          uiTransform={{ margin: { top: 6 } }}
        />

        <UiEntity
          uiTransform={{
            width: '100%',
            display: 'flex',
            flexDirection: 'column',
            margin: { top: 20 },
            padding: 12
          }}
          uiBackground={{ color: Color4.create(0.04, 0.07, 0.11, 1) }}
        >
          <Label value={`TIME REMAINING  ${summary ? fmtTime(summary.timeLeft) : '--:--'}`} fontSize={11} color={muted} />
          <Label value={`BOSS HP  ${bossHpPercent}%`} fontSize={11} color={muted} />
          <Label value={`DAMAGE DEALT  ${Math.round(summary?.damageDealt ?? 0)}`} fontSize={11} color={muted} />
          <Label value={`TURRET RELAYS  ${summary?.turretSwitches ?? 0}`} fontSize={11} color={muted} />
          <Label value={`DRONES DESTROYED  ${summary?.droneKills ?? 0}`} fontSize={11} color={muted} />
          <Label value={`LIMBO TRIPS  ${summary?.limboTrips ?? 0}`} fontSize={11} color={muted} />
        </UiEntity>

        <UiEntity
          uiTransform={{
            width: 220,
            height: 42,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: { top: 20 },
            borderRadius: 6
          }}
          uiBackground={{ color: session.isHost ? Color4.create(0.2, 0.9, 0.3, 1) : Color4.create(0.12, 0.2, 0.27, 1) }}
          onMouseDown={() => {
            if (session.isHost) gameLoop.restart()
          }}
        >
          <Label
            value={session.isHost ? '[ PLAY AGAIN ]' : '[ WAITING FOR HOST ]'}
            fontSize={12}
            color={session.isHost ? Color4.Black() : muted}
          />
        </UiEntity>
      </UiEntity>
    </UiEntity>
  )
}