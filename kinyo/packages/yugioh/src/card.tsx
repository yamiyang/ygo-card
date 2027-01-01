import { View, component, type Node, type PaintOptions } from '@kinyo/ui'
import type { RenderProps } from '@kinyo/template'
import { resolveYugiohData, type YugiohInput, type YugiohData } from './data.js'
import { cardFace } from './face.js'
import {
  Artwork, CardBackground, CardTitle, Classification,
  CombatStats, LinkArrows, PrintingMarks, RulesText, paintLayers,
} from './card-layers.js'
import { yugiohSize, type PreparedYugioh } from './render.js'
import type { CardContext, RasterCanvas } from './painter-types.js'

function CardFace<Image>({ value, resources, width, height }: {
  value: YugiohData
  resources: PreparedYugioh<Image>
  width: number
  height: number
}) {
  const face = cardFace(value)
  const layers = { value, face, profile: resources.config, images: resources.files, width, height }

  return (
    <View width={width} height={height}>
      <CardBackground {...layers} />
      {layers.images.artwork && <Artwork {...layers} />}
      <CardTitle {...layers} />
      <Classification {...layers} />
      <RulesText {...layers} />
      {face.monster && <CombatStats {...layers} />}
      {face.link && <LinkArrows {...layers} />}
      <PrintingMarks {...layers} />
    </View>
  )
}

function paintFace<Image>(canvas: RasterCanvas, face: Node) {
  const { width, height } = canvas
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d') as CardContext<Image> | null
  if (!ctx) throw new Error('A Canvas 2D context is required')
  paintLayers(face, ctx, width, height)
}

/** Mount the same card face on a browser texture or a native Node Canvas. */
export function paintYugioh<Image>(canvas: RasterCanvas, value: YugiohData, resources: PreparedYugioh<Image>) {
  paintFace<Image>(canvas, <CardFace value={value} resources={resources} width={canvas.width} height={canvas.height} />)
}

type CardProps = RenderProps<YugiohInput, PreparedYugioh>

const CardSurface = component<CardProps & { face: Node }>('canvas', () => {
  let surface: HTMLCanvasElement | undefined
  let previous: CardProps | undefined

  return ({ props, ctx, width, height }) => {
    const size = props.resolution ?? yugiohSize
    if (!surface || props.value !== previous?.value || props.resources !== previous.resources
      || surface.width !== size.width || surface.height !== size.height) {
      surface ??= document.createElement('canvas')
      surface.width = size.width
      surface.height = size.height
      paintFace<HTMLImageElement>(surface, props.face)
      previous = props
    }
    ctx.drawImage(surface, 0, 0, width, height)
  }
})

export function YugiohCard(props: CardProps & PaintOptions) {
  const size = props.resolution ?? yugiohSize
  return <CardSurface {...props} face={
    <CardFace value={resolveYugiohData(props.value)} resources={props.resources} {...size} />
  } />
}
