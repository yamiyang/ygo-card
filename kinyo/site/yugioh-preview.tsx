import { View, component, type LocalPointer } from '@kinyo/ui'
import { Mot } from '@kinyo/ui/core'
import type { PreviewProps } from '@kinyo/template'
import { paintReflectionMasks, yugiohSize, type PreparedYugioh, type YugiohData } from '@kinyo/yugioh'
import type { CardCanvases, CardStage } from './yugioh-stage'

type CardProps = PreviewProps<YugiohData, PreparedYugioh>

function surface(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas
}

function cardSurface() {
  return surface(yugiohSize.width, yugiohSize.height)
}

const CardSurface = component<{
  card: CardProps
  pitch: number; yaw: number; insetX: number; insetY: number
  paint: (canvas: HTMLCanvasElement, value: YugiohData, prepared: PreparedYugioh) => void
}>('canvas', ({ signal, onCleanup }) => {
  const stageType = signal<typeof CardStage | undefined>(undefined)
  let stageRequested = false
  let alive = true
  let canvases: CardCanvases | undefined
  let source: CardProps | undefined
  let scene: { canvas: HTMLCanvasElement; app: Mot } | undefined
  let revision = 0
  let unavailable = false
  let masksRevision = -1

  function release() {
    if (!scene) return
    const previous = scene
    scene = undefined
    previous.app.destroy()
    previous.canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext()
  }
  onCleanup(() => { alive = false; release() })

  return ({ ctx, props, width, height, pixelRatio }) => {
    canvases ??= { face: cardSurface(), gold: cardSurface(), holo: cardSurface() }
    const card = props.card
    if (!source || card.value !== source.value || card.resources !== source.resources) {
      props.paint(canvases.face, card.value, card.resources)
      source = card
      revision++
    }

    const tilted = props.pitch !== 0 || props.yaw !== 0
    const Stage = stageType.value
    if (tilted && !stageRequested) {
      stageRequested = true
      void import('./yugioh-stage').then(module => {
        if (alive) stageType.value = module.CardStage
      }, error => {
        if (alive) console.info('Kinyo card preview is using the flat renderer.', error)
      })
    }

    if (!unavailable && tilted && Stage) {
      const w = Math.max(1, Math.round(width * pixelRatio))
      const h = Math.max(1, Math.round(height * pixelRatio))
      try {
        if (!scene || scene.canvas.width !== w || scene.canvas.height !== h) {
          release()
          const canvas = surface(w, h)
          if (!canvas.getContext('webgl2', { alpha: true, antialias: true })) throw Error('WebGL 2 unavailable')
          scene = { canvas, app: new Mot([new Stage({ canvas, width: w, height: h, pixelRatio: 1, alpha: true })]) }
        }
        if (masksRevision !== revision) {
          paintReflectionMasks(canvases.gold.getContext('2d')!, canvases.holo.getContext('2d')!,
            card.value, card.resources)
          masksRevision = revision
        }
        scene.app.render({
          ...canvases, revision, pitch: props.pitch, yaw: props.yaw, fit: card.height / height,
        })
        ctx.drawImage(scene.canvas, 0, 0, width, height)
        return
      } catch (error) {
        unavailable = true
        release()
        console.info('Kinyo card preview is using the flat renderer.', error)
      }
    }
    ctx.drawImage(canvases.face, props.insetX, props.insetY, card.width, card.height)
  }
})

export function yugiohPreview(paint: Parameters<typeof CardSurface>[0]['paint']) {
  return component<CardProps>(({ signal, onCleanup }) => {
    const tilt = signal({ pitch: 0, yaw: 0 })
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    let target = { pitch: 0, yaw: 0 }
    let frame = 0

    function update() {
      frame = 0
      const current = tilt.value
      const pitch = current.pitch + (target.pitch - current.pitch) * 0.25
      const yaw = current.yaw + (target.yaw - current.yaw) * 0.25
      const settled = Math.abs(target.pitch - pitch) + Math.abs(target.yaw - yaw) < 0.002
      tilt.value = settled ? target : { pitch, yaw }
      if (!settled) frame = requestAnimationFrame(update)
    }

    function set(pitch: number, yaw: number) {
      target = { pitch, yaw }
      if (!frame) frame = requestAnimationFrame(update)
    }

    function stop() {
      if (frame) cancelAnimationFrame(frame)
      frame = 0
    }
    function motionChanged() {
      if (!motion.matches) return
      stop()
      target = { pitch: 0, yaw: 0 }
      tilt.value = target
    }
    motion.addEventListener('change', motionChanged)
    onCleanup(() => { stop(); motion.removeEventListener('change', motionChanged) })

    function move(event: LocalPointer) {
      if (event.pointerType !== 'mouse' || motion.matches) return
      set((event.y / event.height - 0.5) * 0.38, (0.5 - event.x / event.width) * 0.48)
    }

    return props => {
      // Size the host itself for the projected card. Kinyo clips each nested
      // paint surface to its parent even when the painter has a negative offset.
      const margin = Math.ceil(props.height * 0.13)
      const insetX = Math.max(0, Math.min(margin, props.x, props.viewportWidth - props.x - props.width))
      const insetY = Math.max(0, Math.min(margin, props.y, props.viewportHeight - props.y - props.height))
      const width = props.width + 2 * insetX
      const height = props.height + 2 * insetY
      return (
        <View position="absolute" left={props.x - insetX} top={props.y - insetY} width={width} height={height}>
          <CardSurface card={props} {...tilt.value} paint={paint} insetX={insetX} insetY={insetY}
            width={width} height={height} />
          <View position="absolute" left={insetX} top={insetY} width={props.width} height={props.height}
            onPointerMove={move} onPointerLeave={() => set(0, 0)} />
        </View>
      )
    }
  })
}
