import { Paint, type Node } from '@kinyo/ui'
import type { YugiohData } from './data.js'
import { type cardFace, typeLine } from './face.js'
import type { CardContext, CardImages, CardProfile, ParagraphLayout } from './painter-types.js'
import { paintParagraph, resolveFont } from './typography.js'

export interface LayerProps<Image> {
  width: number
  height: number
  value: YugiohData
  face: ReturnType<typeof cardFace>
  profile: CardProfile
  images: CardImages<Image>
}

interface PaintFrame<Image> {
  ctx: CardContext<Image>
  width: number
  height: number
  scale: number
}

type LayerPaint<Image> = (ctx: CardContext<Image>, width: number, height: number) => void

function CardLayer<Image>({ width, height, profile, paint }: Pick<LayerProps<Image>, 'width' | 'height' | 'profile'> & {
  paint: (frame: PaintFrame<Image>) => void
}) {
  const paintOnCard: LayerPaint<Image> = (ctx, width, height) => {
    paint({ ctx, width, height, scale: width / profile.style.size[0] })
  }
  return <Paint position="absolute" left={0} top={0} width={width} height={height}
    {...{ paintOnCard }} render={({ ctx, width, height }) =>
      paintOnCard(ctx as unknown as CardContext<Image>, width, height)} />
}

export function paintLayers<Image>(tree: Node, ctx: CardContext<Image>, width: number, height: number) {
  // The face is a stack of overlapping Paint components. Blend their commands
  // on the destination once to keep text and translucent art pixel-identical.
  for (const layer of tree.children) {
    if (layer.type !== 'painter' || !('paintOnCard' in layer.props) || typeof layer.props.paintOnCard !== 'function') {
      throw new Error('The card face accepts only card paint layers')
    }
    const paint = layer.props.paintOnCard as LayerPaint<Image>
    paint(ctx, width, height)
  }
}

const scalePoint = ([x, y]: readonly [number, number], scale: number): [number, number] => [x * scale, y * scale]

type Point = readonly [number, number]
type Rect = readonly [number, number, number, number]

function CardBitmap<Image>({ image, bounds, crop, opacity = 1, ...props }: LayerProps<Image> & {
  image: Image
  bounds: Rect
  crop?: Rect
  opacity?: number
}) {
  return <CardLayer {...props} paint={({ ctx, scale }) => {
    const target = bounds.map(n => n * scale)
    ctx.save()
    ctx.globalAlpha = opacity
    ctx.drawImage(image, ...(crop ?? []), ...target)
    ctx.restore()
  }} />
}

function CardLabel<Image>({
  text, position, font, fontSize, maxWidth, align = 'left', baseline = 'alphabetic',
  weight, color = '#000000', outline, ...props
}: LayerProps<Image> & {
  text: string
  position: Point
  font: string
  fontSize: number
  maxWidth?: number
  align?: 'left' | 'right' | 'measure-right'
  baseline?: CanvasTextBaseline
  weight?: string
  color?: string
  outline?: { color: string; width: number }
}) {
  const family = resolveFont(props.profile.style, font)
  return <CardLayer {...props} paint={({ ctx, scale }) => {
    const [x, y] = scalePoint(position, scale)
    ctx.save()
    ctx.fillStyle = color
    ctx.textBaseline = baseline
    ctx.textAlign = align === 'right' ? 'right' : 'left'
    ctx.font = `${weight ? weight + ' ' : ''}${fontSize * scale}px ${family}`
    const left = align === 'measure-right' ? x - ctx.measureText(text).width : x
    if (maxWidth === undefined) ctx.fillText(text, left, y)
    else ctx.fillText(text, left, y, maxWidth * scale)
    if (outline && maxWidth !== undefined) {
      ctx.strokeStyle = outline.color
      ctx.lineWidth = outline.width * scale
      ctx.strokeText(text, left, y, maxWidth * scale)
    }
    ctx.restore()
  }} />
}

export function CardBackground<Image>(props: LayerProps<Image>) {
  const { frame } = props.images
  return <CardLayer {...props} paint={({ ctx, width, height }) => {
    if (frame) ctx.drawImage(frame, 0, 0, width, height)
  }} />
}

export function Artwork<Image>(props: LayerProps<Image>) {
  const { value, face, profile, images } = props
  const { position, pendulumPosition } = profile.style.artwork
  const bounds = face.pendulum ? pendulumPosition : position
  return <>
    {images.artwork && <CardBitmap {...props} image={images.artwork} bounds={bounds} />}
    {images.artwork && images.foil && value.foilOpacity > 0 &&
      <CardBitmap {...props} image={images.foil} bounds={bounds} opacity={value.foilOpacity} />}
  </>
}

export function CardTitle<Image>(props: LayerProps<Image>) {
  const { value, face, profile } = props
  const color = value.nameColor || (face.monster && !face.xyz && !face.link ? '#000' : '#fff')
  const metallic = value.frame === 'synchro' && ['#fff', '#ffffff', 'white', '#fbd705'].includes(color)
  const outlineColor = value.outlineColor || (metallic ? '#888' : '')
  const outlineWidth = value.outlineWidth || (metallic ? 1.2 : 0)
  const outline = outlineColor && outlineWidth ? { color: outlineColor, width: outlineWidth } : undefined
  return <CardLabel {...props} {...profile.style.title} text={value.name}
    color={color} baseline="middle" outline={outline} />
}

function LevelStars<Image>(props: LayerProps<Image> & { image: Image }) {
  const { profile, face, value, image } = props
  const { level, size } = profile.style
  const [x, y] = level.position
  const [width, height] = level.size
  const stars = Array.from({ length: Math.ceil(value.level) }, (_, index) => {
    const left = face.xyz ? size[0] - width - x + level.distance * index : x - level.distance * index
    return <CardBitmap key={index} {...props} image={image} bounds={[left, y, width, height]} />
  })
  return <>{stars}</>
}

export function Classification<Image>(props: LayerProps<Image>) {
  const { value, face, profile, images } = props
  const { attribute, race, type } = profile.style
  const text = typeLine(value, face, profile.labels)
  return <>
    {images.attribute && <CardBitmap {...props} image={images.attribute} bounds={attribute.position}
      crop={[0, 0, ...attribute.size]} />}
    {images.level && face.monster && !face.link && <LevelStars {...props} image={images.level} />}
    {face.monster ? <CardLabel {...props} {...race} text={text} weight={race.fontWeight} /> : <>
      <CardLabel {...props} {...type} text={text} align="measure-right" />
      {images.icon && <CardBitmap {...props} image={images.icon} bounds={[...type.icon, ...type.iconSize]} />}
    </>}
  </>
}

function RulesParagraph<Image>({ text, layout, measurementFont, ...props }: LayerProps<Image> & {
  text: string
  layout: ParagraphLayout
  measurementFont?: string
}) {
  return <CardLayer {...props} paint={({ ctx, scale }) => paintParagraph(
    ctx, text, layout, props.profile.style, scale, props.value.language === 'en', measurementFont,
  )} />
}

function PendulumRules<Image>(props: LayerProps<Image>) {
  const { value, profile } = props
  const rules = profile.style.monsterRules
  const layout = {
    font: rules.font, fontSize: rules.pendulumFontSize, position: rules.pendulumPosition,
    maxWidth: rules.pendulumMaxWidth, maxLines: rules.pendulumMaxLines,
    lineHeight: rules.pendulumLineHeight, style: rules.style,
  }
  return <>
    {!!value.pendulumEffect && <RulesParagraph {...props} text={value.pendulumEffect}
      layout={layout} measurementFont={rules.font} />}
    {!!value.pendulumScale && <PendulumScale {...props} />}
  </>
}

function PendulumScale<Image>(props: LayerProps<Image>) {
  const { value, profile } = props
  const { font, fontSize, left, right } = profile.style.pendulumScale
  return <CardLayer {...props} paint={({ ctx, scale }) => {
    ctx.fillStyle = '#000000'
    ctx.font = `${fontSize * scale}px ${resolveFont(profile.style, font)}`
    const text = String(value.pendulumScale)
    const halfWidth = ctx.measureText(text).width / 2
    for (const [x, y] of [left, right]) {
      ctx.fillText(text, (x - halfWidth) * scale, y * scale)
    }
  }} />
}

export function RulesText<Image>(props: LayerProps<Image>) {
  const { value, face, profile } = props
  return <>
    <RulesParagraph {...props} text={value.description}
      layout={face.monster ? profile.style.monsterRules : profile.style.spellRules} />
    {face.pendulum && <PendulumRules {...props} />}
  </>
}

function StatsDivider<Image>(props: LayerProps<Image>) {
  const { line } = props.profile.style
  return <CardLayer {...props} paint={({ ctx, scale }) => {
    const [x, y] = scalePoint(line.position, scale)
    ctx.lineWidth = line.lineWidth * scale
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + line.width * scale, y)
    ctx.stroke()
  }} />
}

export function CombatStats<Image>(props: LayerProps<Image>) {
  const { value, face, profile } = props
  const { attack, defense } = profile.style
  const label = face.link ? defense.linkLabel : defense.label
  const labelPosition = face.link ? defense.linkLabelPosition : defense.labelPosition
  const font = face.link ? defense.font : attack.font
  const fontSize = face.link ? defense.linkFontSize : attack.fontSize
  const rating = face.link ? String(value.arrows.slice(0, 8).filter(Boolean).length) : value.defense
  return <>
    <StatsDivider {...props} />
    <CardLabel {...props} {...attack} text={value.attack} align="right" />
    <CardLabel {...props} text={attack.label} position={attack.labelPosition}
      font={attack.font} fontSize={attack.fontSize} align="right" />
    <CardLabel {...props} {...defense} text={rating} font={font} fontSize={fontSize} align="right" />
    <CardLabel {...props} text={label} position={labelPosition} font={font} fontSize={fontSize} align="right" />
  </>
}

export function LinkArrows<Image>(props: LayerProps<Image>) {
  const { value, face, profile, images } = props
  return <CardLayer {...props} paint={({ ctx, scale }) => {
    if (!face.link) return
    const { center, arrow1, arrow2 } = profile.style.linkArrows
    const orders = [[6, 3, 1, 4], [5, 0, 2, 7]] as const
    const assets = [[images.arrow1_0, images.arrow1_1], [images.arrow2_0, images.arrow2_1]] as const

    ctx.save()
    ctx.translate(...scalePoint(center, scale))
    orders.forEach((order, group) => {
      const { position, size } = group === 0 ? arrow1 : arrow2
      ctx.save()
      order.forEach((direction, i) => {
        if (i) ctx.rotate(Math.PI / 2)
        const image = assets[group][value.arrows[direction] ? 1 : 0]
        if (image) ctx.drawImage(image, ...scalePoint(position, scale), ...scalePoint(size, scale))
      })
      ctx.restore()
    })
    ctx.restore()
  }} />
}

export function PrintingMarks<Image>(props: LayerProps<Image>) {
  const { value, face, profile, images } = props
  const { holo, setCode, password, copyright } = profile.style
  const color = face.xyz && !face.pendulum ? '#ffffff' : '#000000'
  const setCodePosition = face.link ? setCode.linkPosition : face.pendulum ? setCode.pendulumPosition : setCode.position
  return <>
    {value.hologram && images.holo && <CardBitmap {...props} image={images.holo}
      bounds={[...holo.position, ...holo.size]} />}
    {value.showSetCode && !!value.setCode && <CardLabel {...props} {...setCode}
      position={setCodePosition} text={value.setCode} color={color} align={face.pendulum ? 'left' : 'right'} />}
    {value.showPassword && !!value.password && <CardLabel {...props} {...password}
      text={value.password.padStart(8, '0').slice(-8)} color={color} />}
    <CardLabel {...props} {...copyright} text={value.copyright} color={color} align="right" />
  </>
}
