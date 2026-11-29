import { ColorGradient, engine, EnvironmentFog, Skybox, Sun } from '@dcl/sdk/ecs'
import { Color4, Vector3 } from '@dcl/sdk/math'

const constant = (color: Color4): ColorGradient => ({ keys: [{ time: 0, color }] })

export function setupSkybox(): void {
  Skybox.createOrReplace(engine.RootEntity, {
    skyboxTexture: 'assets/textures/skybox_planet_stars.jpg',
    skyColors: {
      zenith: constant(Color4.create(0.02, 0.03, 0.08, 1)),
      horizon: constant(Color4.create(0.05, 0.12, 0.22, 1)),
      nadir: constant(Color4.create(0.01, 0.02, 0.04, 1))
    }
  })

  Sun.createOrReplace(engine.RootEntity, {
    color: constant(Color4.create(1, 0.75, 0.55, 1)),
    intensity: 0.5,
    visible: false,
    direction: Vector3.create(-1, -1, 0)
  })

  EnvironmentFog.createOrReplace(engine.RootEntity, {
    color: constant(Color4.create(0.03, 0.06, 0.12, 1)),
    density: 0.0008
  })
}