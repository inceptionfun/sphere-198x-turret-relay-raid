import { AudioSource, engine, Entity, Transform } from '@dcl/sdk/ecs'
import * as utils from '@dcl-sdk/utils'
import { Vector3 } from '@dcl/sdk/math'

class AudioBus {
  ready = false
  playCue(name: string, position?: Vector3): void {
    console.log(`[audio] ${name}`)
    if (!this.ready) return
    const entity: Entity = engine.addEntity()
    Transform.create(entity, { position: position ?? Vector3.Zero() })
    AudioSource.create(entity, { audioClipUrl: `assets/audio/${name}.mp3`, playing: true, loop: false, volume: 0.8 })
    utils.timers.setTimeout(() => engine.removeEntity(entity), 5000)
  }
}
export const audio = new AudioBus()
