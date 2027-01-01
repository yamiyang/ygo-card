import tables from './legacy-data.json'

type LegacyFields = Record<string, unknown>

function typeCode(value: unknown) {
  if (typeof value !== 'string') return value
  return (tables.aliases as Record<string, string>)[value] ?? value
}

/** Translate the old text tuple or database fields at the SDK boundary. */
export function readLegacyData(raw: LegacyFields): LegacyFields {
  const value = typeof raw.type === 'number' ? decodeDatabaseCard(raw) : raw
  const [category, frame, trait, extra] = Array.isArray(value.types)
    ? value.types : [value.type, value.type2, value.type3, value.type4]
  return {
    ...value, type: category, type2: typeCode(frame), type3: typeCode(trait), type4: typeCode(extra),
  }
}

function decodeDatabaseCard(raw: LegacyFields): LegacyFields {
  const types = (tables.type as Record<string, string[]>)[String(raw.type)]
  if (!types) throw new Error(`Unsupported legacy database card type: ${raw.type}`)
  const [type, type2, type3, type4] = types
  let desc = typeof raw.desc === 'string' ? raw.desc : ''
  let lb_num: number | undefined
  let lb_desc: string | undefined
  if (type3 === 'lb') {
    lb_num = Number.parseInt(desc.slice(1), 10)
    const pendulum = desc.split('→')[1]
    if (pendulum) {
      lb_desc = pendulum.split('【')[0].trim().replace(/\r?\n/g, '')
      desc = pendulum.split('】')[1]?.trim() ?? desc
    }
  }
  desc = desc.replace(/(.*?\r?\n)/g, (line: string, _, index: number) =>
    ['rh', 'tt', 'cl', 'lj'].includes(type2) && index === 0 ? line : line.trim())
  const level = Number(raw.level)
  const bits = level.toString(2)
  const stars = level < 13 ? level : Number.parseInt(bits.slice(-4).slice(0, bits.length - 1), 2)
  return {
    _id: String(raw.id), name: raw.name, type, type2, type3, type4, desc, lb_num, lb_desc,
    attack: raw.atk === -2 ? '?' : raw.atk, defend: raw.def === -2 ? '?' : raw.def,
    level: stars,
    race: (tables.race as Record<string, string>)[String(raw.race)],
    attribute: (tables.attribute as Record<string, string>)[String(raw.attribute)],
  }
}
