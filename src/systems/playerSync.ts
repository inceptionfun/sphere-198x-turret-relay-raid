import { engine, Entity, Schemas } from '@dcl/sdk/ecs'
import { syncEntity } from '@dcl/sdk/network'

const PlayerState = engine.defineComponent('sphere198x::PlayerState', {
  playerId: Schemas.String,
  inLimbo: Schemas.Boolean,
  limboUntil: Schemas.Int64
})

class PlayerSync {
  private localStateEntity!: Entity

  init(localPlayerId: string): void {
    if (this.localStateEntity) return
    this.localStateEntity = engine.addEntity()
    PlayerState.create(this.localStateEntity, {
      playerId: localPlayerId,
      inLimbo: false,
      limboUntil: 0
    })
    syncEntity(this.localStateEntity, [PlayerState.componentId])
  }

  setLocalLimbo(inLimbo: boolean, limboUntil = 0): void {
    if (!this.localStateEntity) return
    const state = PlayerState.getMutable(this.localStateEntity)
    state.inLimbo = inLimbo
    state.limboUntil = limboUntil
  }

  countPlayersInLimbo(): number {
    let count = 0
    const now = Date.now()
    for (const [entity] of engine.getEntitiesWith(PlayerState)) {
      const state = PlayerState.get(entity)
      if (state.inLimbo && state.limboUntil > now) count += 1
    }
    return count
  }
}

export const playerSync = new PlayerSync()