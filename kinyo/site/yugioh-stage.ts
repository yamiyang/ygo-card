import { yugiohSize } from '@kinyo/yugioh'
import {
  CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, Vector2,
} from 'three'
import { ThreeStage, type SceneContext } from '../vendor/kinyo-three'

export type CardCanvases = { face: HTMLCanvasElement; gold: HTMLCanvasElement; holo: HTMLCanvasElement }
type StageProps = CardCanvases & { pitch: number; yaw: number; revision: number; fit: number }

export class CardStage extends ThreeStage<StageProps> {
  render({ scene, camera, own }: SceneContext) {
    const face = own(new CanvasTexture(this.props.face))
    const gold = own(new CanvasTexture(this.props.gold))
    const holo = own(new CanvasTexture(this.props.holo))
    face.colorSpace = SRGBColorSpace

    const angle = { value: new Vector2() }
    const material = own(new MeshBasicMaterial({ map: face, transparent: true, toneMapped: false }))
    material.onBeforeCompile = shader => {
      shader.uniforms.goldMask = { value: gold }
      shader.uniforms.holoMask = { value: holo }
      shader.uniforms.cardAngle = angle
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <map_pars_fragment>', `#include <map_pars_fragment>
          uniform sampler2D goldMask;
          uniform sampler2D holoMask;
          uniform vec2 cardAngle;
        `)
        .replace('#include <map_fragment>', `#include <map_fragment>
          float strength = smoothstep(0.0, 0.26, length(cardAngle));
          float sweep = dot(vMapUv - vec2(0.5), vec2(0.62, -0.78)) - cardAngle.y * 1.3 + cardAngle.x;
          float glint = exp(-26.0 * sweep * sweep);
          float title = texture2D(goldMask, vMapUv).a * strength * (0.30 + 0.65 * glint);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.97, 0.72), title);
          float stamp = texture2D(holoMask, vMapUv).a * strength;
          float spectrum = (vMapUv.x - vMapUv.y) * 80.0 + 11.0 * (cardAngle.x + cardAngle.y);
          vec3 prism = 0.55 + 0.45 * cos(spectrum + vec3(0.0, 2.09, 4.19));
          vec3 holographic = mix(prism, vec3(1.0), 0.65);
          diffuseColor.rgb = mix(diffuseColor.rgb, holographic, stamp * (0.55 + 0.35 * glint));
        `)
    }
    const mesh = new Mesh(own(new PlaneGeometry(yugiohSize.width / yugiohSize.height, 1)), material)
    scene.add(mesh)
    camera.fov = 29
    let revision = -1
    return () => {
      const props = this.props
      if (props.revision !== revision) {
        face.needsUpdate = gold.needsUpdate = holo.needsUpdate = true
        revision = props.revision
      }
      camera.position.z = 0.5 / (props.fit * Math.tan(camera.fov * Math.PI / 360))
      mesh.rotation.set(props.pitch, props.yaw, 0)
      angle.value.set(props.pitch, props.yaw)
    }
  }
}
