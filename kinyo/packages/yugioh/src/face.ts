import { canPendulum, frames, isMonster, spellTypes, trapTypes, type YugiohData } from './data.js'
import type { CardImages, CardLabels } from './painter-types.js'

const specialFrames = new Set(['fusion', 'ritual', 'synchro', 'xyz', 'link'])

export function cardFace(value: YugiohData) {
  const monster = isMonster(value.frame)
  const subtypeOptions: readonly string[] = value.frame === 'spell' ? spellTypes : trapTypes
  return {
    monster,
    pendulum: value.pendulum && canPendulum(value.frame),
    link: value.frame === 'link',
    xyz: value.frame === 'xyz',
    subtype: !monster && subtypeOptions.includes(value.subtype) ? value.subtype : 'tc',
  }
}

export function cardAssetPaths(value: YugiohData): CardImages<string> {
  const face = cardFace(value)
  const lang = value.language === 'en' ? 'en' : value.language.startsWith('jp') ? 'jp' : 'cn'
  const frame = face.monster ? `monster_${frames[value.frame]}${face.pendulum ? '_lb' : ''}` : value.frame
  return {
    frame: `frame/${frame}.jpg`,
    attribute: `attribute/${lang}/${face.monster ? value.attribute : value.frame}.png`,
    ...(face.monster && !face.link && { level: `star/${face.xyz ? 'rank' : 'level'}.png` }),
    ...(face.link && {
      arrow1_0: 'arrow/arrow1_0.png', arrow1_1: 'arrow/arrow1_1.png',
      arrow2_0: 'arrow/arrow2_0.png', arrow2_1: 'arrow/arrow2_1.png',
    }),
    ...(face.subtype !== 'tc' && { icon: `icon/${face.subtype}.png` }),
    ...(value.hologram && { holo: 'holo/holo.png' }),
  }
}

export function typeLine(value: YugiohData, face: ReturnType<typeof cardFace>, labels: CardLabels) {
  const [open, close] = labels.brackets
  if (!face.monster) {
    const label = value.frame === 'spell' ? labels.spell : labels.trap
    const gap = face.subtype === 'tc' ? '' : value.language === 'en' ? '     ' : '   '
    return `${open}${label}${gap}${close}`
  }

  const main = frames[value.frame]
  const first = face.pendulum ? 'lb' : value.trait
  const second = value.extraTrait
  const parts = [labels.race[value.race] || value.race]
  if (specialFrames.has(value.frame)) parts.push(String(labels.type[main]))
  if (first && first !== 'tc') parts.push(String(labels.type[first]))
  if (second && second !== 'tc' && second !== first) parts.push(String(labels.type[second]))
  if (![main, first, second].includes('tc')) parts.push(String(labels.type.xg))
  else if (!specialFrames.has(value.frame)) parts.push(String(labels.type.tc))
  return open + parts.join('/') + close
}
