import { transType, variation } from './legacy-source.js'

export const frames = {
  normal: 'tc', effect: 'xg', ritual: 'ys', fusion: 'rh', synchro: 'tt',
  xyz: 'cl', link: 'lj', token: 'tk', spell: 'spell', trap: 'trap',
} as const
export const attributes = ['dark', 'light', 'earth', 'water', 'fire', 'wind', 'divine'] as const
export const monsterTraits = ['', 'tc', 'ec', 'tz', 'tm', 'kt', 'lh', 'fz', 'ts', 'xg'] as const
export const spellTypes = ['tc', 'ys', 'sg', 'zb', 'cd', 'yx'] as const
export const trapTypes = ['tc', 'fj', 'yx'] as const
export const languages = ['cn', 'cnSimplify', 'jp', 'jpNotation', 'en'] as const
export const arrowBits = [0x40, 0x80, 0x100, 0x8, 0x20, 0x1, 0x2, 0x4] as const

export type Frame = keyof typeof frames
export type Language = typeof languages[number]
export type Attribute = typeof attributes[number]
export interface YugiohData {
  name: string
  description: string
  artwork: string
  language: Language
  frame: Frame
  subtype: string
  attribute: Attribute
  race: string
  trait: string
  extraTrait: string
  level: number
  attack: string
  defense: string
  pendulum: boolean
  pendulumScale: number
  pendulumEffect: string
  arrows: readonly boolean[]
  setCode: string
  password: string
  copyright: string
  showSetCode: boolean
  showPassword: boolean
  hologram: boolean
  nameColor: string
  outlineColor: string
  outlineWidth: number
  foilImage: string
  foilOpacity: number
}

export type ModernYugiohInput = Pick<YugiohData, 'name'> & Partial<Omit<YugiohData, 'name'>>

type LegacyCategory = 'monster' | 'spell' | 'trap'
type LegacyTypeList = readonly [LegacyCategory, string, string?, string?]

interface LegacyCardFields {
  name: string
  type2?: string
  type3?: string
  type4?: string
  desc?: string
  _id?: string | number
  lang?: Language
  artwork?: string
  attribute?: Attribute
  race?: string
  level?: number
  attack?: string | number
  defend?: string | number
  link?: readonly boolean[]
  lb_num?: number
  lb_number?: number
  lb_desc?: string
  cardbag?: string
  copyright?: string
  color?: string
  outlineColor?: string
  outlineWidth?: number
  holo?: boolean
  cardbagSwitch?: boolean
  passwordSwitch?: boolean
}

export type LegacyYugiohInput = LegacyCardFields & (
  { type: LegacyCategory; types?: LegacyTypeList } |
  { type?: LegacyCategory; types: LegacyTypeList }
)

export type YugiohInput = ModernYugiohInput | LegacyYugiohInput

export function emptyCard(): YugiohData {
  return {
    name: '', description: '', artwork: '',
    language: 'cn', frame: 'effect', subtype: 'tc', attribute: 'light', race: 'spellcaster',
    trait: '', extraTrait: '', level: 4, attack: '1600', defense: '1200',
    pendulum: false, pendulumScale: 4, pendulumEffect: '', arrows: arrowBits.map(() => false),
    setCode: '', password: '', copyright: '', showSetCode: false, showPassword: false,
    hologram: false, nameColor: '', outlineColor: '', outlineWidth: 0, foilImage: '', foilOpacity: 0,
  }
}

export function resolveYugiohData(value: YugiohInput): YugiohData {
  if ('type' in value || 'types' in value) {
    return fromLegacy({ ...value }, {
      holo: value.holo, cardbagSwitch: value.cardbagSwitch, passwordSwitch: value.passwordSwitch,
    })
  }
  return Object.assign(emptyCard(), Object.fromEntries(
    Object.entries(value).filter(([, entry]) => entry !== undefined),
  ))
}

export function canPendulum(frame: Frame) {
  return frame !== 'link' && frame !== 'token' && frame !== 'spell' && frame !== 'trap'
}

export function isMonster(frame: Frame) {
  return frame !== 'spell' && frame !== 'trap'
}

export function selectFrame(data: YugiohData, frame: Frame): YugiohData {
  return {
    ...data, frame,
    subtype: frame === data.frame ? data.subtype : 'tc',
    pendulum: canPendulum(frame) && data.pendulum,
  }
}

export function toLegacy(data: YugiohData) {
  const monster = isMonster(data.frame)
  const legalSubtypes: readonly string[] = data.frame === 'spell' ? spellTypes : trapTypes
  return {
    name: data.name,
    type: monster ? 'monster' : data.frame,
    type2: monster ? frames[data.frame] : legalSubtypes.includes(data.subtype) ? data.subtype : 'tc',
    type3: monster ? data.pendulum && canPendulum(data.frame) ? 'lb' : data.trait : '',
    type4: monster ? data.extraTrait : '',
    attribute: data.attribute, race: data.race, level: data.level,
    attack: data.attack, defend: data.defense,
    link: arrowBits.map((_, index) => Boolean(data.arrows[index])),
    desc: data.description, lb_desc: data.pendulumEffect, lb_num: data.pendulumScale,
    cardbag: data.setCode, _id: data.password, copyright: data.copyright,
  }
}

export interface LegacyOptions {
  lang?: Language
  holo?: boolean
  cardbagSwitch?: boolean
  passwordSwitch?: boolean
  artwork?: string
}

export function fromLegacy(raw: Record<string, unknown>, options: LegacyOptions = {}): YugiohData {
  const data = transType(typeof raw.type === 'number' ? variation(raw) || raw : raw)
  const base = emptyCard()
  const type2 = data.type2 === 'token' || data.type2 === 'to' ? 'tk' : data.type2
  const frame = data.type === 'spell' || data.type === 'trap' ? data.type
    : (Object.keys(frames) as Frame[]).find(key => frames[key] === type2) ?? base.frame
  const text = (value: unknown, fallback = '') =>
    typeof value === 'string' || typeof value === 'number' ? String(value) : fallback
  const number = (value: unknown, fallback: number) =>
    value != null && value !== '' && Number.isFinite(Number(value)) ? Number(value) : fallback
  const language = options.lang ?? data.lang
  const attributesList: readonly unknown[] = attributes
  const arrows = Array.isArray(data.link) && data.link.length >= 8
    ? data.link.slice(0, 8).map(Boolean)
    : arrowBits.map(bit => Boolean(Number(data.defend) & bit))

  return {
    ...base, frame, arrows, artwork: options.artwork ?? text(data.artwork),
    language: languages.includes(language as Language) ? language as Language : base.language,
    name: text(data.name), description: text(data.desc), subtype: text(data.type2, 'tc'),
    attribute: attributesList.includes(data.attribute) ? data.attribute as Attribute : base.attribute,
    race: text(data.race, base.race), trait: data.type3 === 'lb' ? '' : text(data.type3),
    extraTrait: text(data.type4), level: number(data.level, base.level),
    attack: text(data.attack, base.attack), defense: text(data.defend, base.defense),
    pendulum: data.type3 === 'lb' && canPendulum(frame), pendulumScale: number(data.lb_num ?? data.lb_number, 0),
    pendulumEffect: text(data.lb_desc), setCode: text(data.cardbag), password: text(data._id),
    copyright: text(data.copyright), showSetCode: options.cardbagSwitch ?? false,
    showPassword: options.passwordSwitch ?? false, hologram: options.holo ?? true,
    nameColor: text(data.color), outlineColor: text(data.outlineColor),
    outlineWidth: number(data.outlineWidth, 0),
  }
}
