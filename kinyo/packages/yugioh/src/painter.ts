import type { YugiohData } from './data.js'
import { cardFace, typeLine } from './face.js'
import type { CardContext, CardImages, CardProfile, RasterCanvas } from './painter-types.js'
import { paintParagraph, resolveFont } from './typography.js'

interface PaintFrame<Image> {
  ctx: CardContext<Image>
  value: YugiohData
  face: ReturnType<typeof cardFace>
  profile: CardProfile
  images: CardImages<Image>
  scale: number
}

const scalePoint = ([x, y]: readonly [number, number], scale: number): [number, number] => [x * scale, y * scale]

function paintArtwork<Image>({ ctx, value, face, profile, images, scale }: PaintFrame<Image>) {
  if (!images.artwork) return
  const { artwork } = profile.style
  const bounds = (face.pendulum ? artwork.pendulumPosition : artwork.position).map(n => n * scale)
  ctx.drawImage(images.artwork, ...bounds)
  if (images.foil && value.foilOpacity > 0) {
    ctx.save()
    ctx.globalAlpha = value.foilOpacity
    ctx.drawImage(images.foil, ...bounds)
    ctx.restore()
  }
}

function paintTitle<Image>({ ctx, value, face, profile, scale }: PaintFrame<Image>) {
  const layout = profile.style
  const { title } = layout
  const color = value.nameColor || (face.monster && !face.xyz && !face.link ? '#000' : '#fff')
  const [x, y] = scalePoint(title.position, scale)
  const maxWidth = title.maxWidth * scale
  ctx.save()
  ctx.fillStyle = color
  ctx.textBaseline = 'middle'
  ctx.font = `${title.fontSize * scale}px ${resolveFont(layout, title.font)}`
  ctx.fillText(value.name, x, y, maxWidth)

  const metallic = value.frame === 'synchro' && ['#fff', '#ffffff', 'white', '#fbd705'].includes(color)
  const outlineColor = value.outlineColor || (metallic ? '#888' : '')
  const outlineWidth = value.outlineWidth || (metallic ? 1.2 : 0)
  if (outlineColor && outlineWidth) {
    ctx.strokeStyle = outlineColor
    ctx.lineWidth = outlineWidth * scale
    ctx.strokeText(value.name, x, y, maxWidth)
  }
  ctx.restore()
}

function paintClassification<Image>({ ctx, value, face, profile, images, scale }: PaintFrame<Image>) {
  const layout = profile.style
  const { attribute, level, race, type } = layout
  if (images.attribute) {
    ctx.drawImage(images.attribute, 0, 0, ...attribute.size, ...attribute.position.map(n => n * scale))
  }
  if (images.level && face.monster && !face.link) {
    const [x, y] = level.position
    const [w, h] = scalePoint(level.size, scale)
    for (let i = 0; i < value.level; i++) {
      const left = face.xyz ? layout.size[0] - level.size[0] - x + level.distance * i
        : x - level.distance * i
      ctx.drawImage(images.level, left * scale, y * scale, w, h)
    }
  }

  const text = typeLine(value, face, profile.labels)
  ctx.fillStyle = '#000000'
  if (face.monster) {
    ctx.font = `${race.fontWeight ? race.fontWeight + ' ' : ''}${race.fontSize * scale}px ${resolveFont(layout, race.font)}`
    ctx.fillText(text, ...scalePoint(race.position, scale), race.maxWidth * scale)
    return
  }
  ctx.font = `${type.fontSize * scale}px ${resolveFont(layout, type.font)}`
  const [x, y] = scalePoint(type.position, scale)
  ctx.fillText(text, x - ctx.measureText(text).width, y)
  if (images.icon) ctx.drawImage(images.icon, ...scalePoint(type.icon, scale), ...scalePoint(type.iconSize, scale))
}

function paintRules<Image>({ ctx, value, face, profile, scale }: PaintFrame<Image>) {
  const layout = profile.style
  const english = value.language === 'en'
  paintParagraph(ctx, value.description, face.monster ? layout.monsterRules : layout.spellRules, layout, scale, english)
  if (!face.pendulum) return

  const rules = layout.monsterRules
  if (value.pendulumEffect) {
    paintParagraph(ctx, value.pendulumEffect, {
      font: rules.font, fontSize: rules.pendulumFontSize, position: rules.pendulumPosition,
      maxWidth: rules.pendulumMaxWidth, maxLines: rules.pendulumMaxLines,
      lineHeight: rules.pendulumLineHeight, style: rules.style,
    }, layout, scale, english, rules.font)
  }

  // A zero scale was omitted in the original rendering path.
  if (!value.pendulumScale) return
  const { font, fontSize, left, right } = layout.pendulumScale
  ctx.fillStyle = '#000000'
  ctx.font = `${fontSize * scale}px ${resolveFont(layout, font)}`
  const text = String(value.pendulumScale)
  const halfWidth = ctx.measureText(text).width / 2
  for (const [x, y] of [left, right]) {
    ctx.fillText(text, (x - halfWidth) * scale, y * scale)
  }
}

function paintStats<Image>({ ctx, value, face, profile, scale }: PaintFrame<Image>) {
  if (!face.monster) return
  const layout = profile.style
  const { line, attack, defense } = layout
  const [x, y] = scalePoint(line.position, scale)
  ctx.lineWidth = line.lineWidth * scale
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo((line.position[0] + line.width) * scale, y)
  ctx.stroke()

  ctx.save()
  ctx.fillStyle = '#000000'
  ctx.textAlign = 'right'
  ctx.font = `${attack.fontSize * scale}px ${resolveFont(layout, attack.font)}`
  ctx.fillText(value.attack, ...scalePoint(attack.position, scale), attack.maxWidth * scale)
  ctx.fillText(attack.label, ...scalePoint(attack.labelPosition, scale))

  if (face.link) {
    ctx.font = `${defense.linkFontSize * scale}px ${resolveFont(layout, defense.font)}`
    const rating = value.arrows.slice(0, 8).filter(Boolean).length
    ctx.fillText(String(rating), ...scalePoint(defense.position, scale), defense.maxWidth * scale)
    ctx.fillText(defense.linkLabel, ...scalePoint(defense.linkLabelPosition, scale))
  } else {
    ctx.fillText(value.defense, ...scalePoint(defense.position, scale), defense.maxWidth * scale)
    ctx.fillText(defense.label, ...scalePoint(defense.labelPosition, scale))
  }
  ctx.restore()
}

function paintLinkArrows<Image>({ ctx, value, face, profile, images, scale }: PaintFrame<Image>) {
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
}

function paintPrinting<Image>({ ctx, value, face, profile, images, scale }: PaintFrame<Image>) {
  const layout = profile.style
  const { holo, setCode, password, copyright } = layout
  if (images.holo && value.hologram) {
    ctx.drawImage(images.holo, ...scalePoint(holo.position, scale), ...scalePoint(holo.size, scale))
  }
  const ink = face.xyz && !face.pendulum ? '#ffffff' : '#000000'
  ctx.save()
  ctx.fillStyle = ink
  if (value.setCode && value.showSetCode) {
    const position = face.link ? setCode.linkPosition : face.pendulum ? setCode.pendulumPosition : setCode.position
    ctx.save()
    ctx.textAlign = face.pendulum ? 'left' : 'right'
    ctx.font = `${setCode.fontSize * scale}px ${resolveFont(layout, setCode.font)}`
    ctx.fillText(value.setCode, ...scalePoint(position, scale))
    ctx.restore()
  }
  if (value.password && value.showPassword) {
    ctx.font = `${password.fontSize * scale}px ${resolveFont(layout, password.font)}`
    ctx.fillText(value.password.padStart(8, '0').slice(-8), ...scalePoint(password.position, scale))
  }
  ctx.textAlign = 'right'
  ctx.font = `${copyright.fontSize * scale}px ${resolveFont(layout, copyright.font)}`
  ctx.fillText(value.copyright, ...scalePoint(copyright.position, scale))
  ctx.restore()
}

/** Paint in stacking order, on one surface so transparency and text AA compose once. */
export function paintCard<Image>(canvas: RasterCanvas, value: YugiohData, profile: CardProfile, images: CardImages<Image>) {
  const { width, height } = canvas
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d') as CardContext<Image> | null
  if (!ctx) throw new Error('A Canvas 2D context is required')
  const frame = { ctx, value, face: cardFace(value), profile, images, scale: width / profile.style.size[0] }
  if (images.frame) ctx.drawImage(images.frame, 0, 0, width, height)
  paintArtwork(frame)
  paintTitle(frame)
  paintClassification(frame)
  paintRules(frame)
  paintStats(frame)
  paintLinkArrows(frame)
  paintPrinting(frame)
}
