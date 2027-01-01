import { configs, paintLegacy } from './legacy-source.js'
import type { LegacyConfig, RasterCanvas } from './painter-types.js'
import { attributes, toLegacy, type YugiohData } from './data.js'

export const yugiohSize = { width: 813, height: 1185 }

export interface YugiohAssets {
  resolve: (path: string) => string
}

export interface PreparedYugioh<Image = HTMLImageElement> {
  config: LegacyConfig
  files: Record<string, Image>
}

interface ResourcePlatform<Image> {
  loadImage(url: string): Promise<Image>
  loadArtwork?(url: string): Promise<Image>
  loadFont(url: string, family: string): Promise<string>
}

export function assetDirectory(root: string): YugiohAssets {
  return { resolve: path => `${root.replace(/\/$/, '')}/${path}` }
}

function cached<Key, Value>(cache: Map<Key, Promise<Value>>, key: Key, load: () => Promise<Value>) {
  let task = cache.get(key)
  if (!task) {
    task = load().catch(error => {
      if (cache.get(key) === task) cache.delete(key)
      throw error
    })
    cache.set(key, task)
  }
  return task
}

let nextFontFamily = 0

export function resourceLoader(assets: YugiohAssets) {
  return createResourceLoader(assets, {
    async loadImage(url) {
      const image = new Image()
      if (/^https?:/i.test(url)) image.crossOrigin = 'anonymous'
      image.src = url
      await image.decode().catch(() => { throw new Error(`无法加载图片 ${url.slice(0, 120)}`) })
      return image
    },
    async loadFont(url, family) {
      const face = new FontFace(family, `url(${JSON.stringify(url)})`)
      await face.load().catch(() => { throw new Error(`无法加载字体 ${url}`) })
      document.fonts.add(face)
      return family
    },
  })
}

export function createResourceLoader<Image>(assets: YugiohAssets, platform: ResourcePlatform<Image>) {
  const fixedImages = new Map<string, Promise<Image>>()
  const faces = new Map<string, Promise<string>>()
  const photos = new Map<string, Promise<Image>>()

  function loadPhoto(url: string) {
    if (photos.size >= 4 && !photos.has(url)) {
      const oldest = photos.keys().next().value
      if (oldest !== undefined) photos.delete(oldest)
    }
    return cached(photos, url, () => (platform.loadArtwork ?? platform.loadImage)(url))
  }

  function loadFace(name: string, url: string) {
    return cached(faces, JSON.stringify([name, url]), () =>
      platform.loadFont(url, `KinyoYugioh${++nextFontFamily}`))
  }

  return async function prepare(data: YugiohData): Promise<PreparedYugioh<Image>> {
    const card = toLegacy(data)
    const original = configs[data.language]
    const lang = data.language === 'en' ? 'en' : data.language.startsWith('jp') ? 'jp' : 'cn'
    const monster = card.type === 'monster'
    if (monster && !attributes.includes(data.attribute)) throw new Error('Invalid monster attribute')
    const frame = monster ? `monster_${card.type2}${card.type3 === 'lb' ? '_lb' : ''}` : card.type
    const paths: Record<string, string> = {
      mold: `frame/${frame}.jpg`,
      attribute: `attribute/${lang}/${monster ? data.attribute : card.type}.png`,
    }
    if (monster) paths.level = `star/${card.type2 === 'cl' ? 'rank' : 'level'}.png`
    if (card.type2 === 'lj') {
      for (const arrow of ['arrow1_0', 'arrow1_1', 'arrow2_0', 'arrow2_1']) {
        paths[arrow] = `arrow/${arrow}.png`
      }
    }
    if (!monster && card.type2 !== 'tc') paths.icon = `icon/${card.type2}.png`
    if (data.hologram) paths.holo = 'holo/holo.png'

    const [fontEntries, imageEntries, artwork, foil] = await Promise.all([
      Promise.all(Object.entries(original.fonts).map(async ([name, font]) => {
        const filename = font.name === 'cn_simplify.ttf' ? 'cn_simplify.TTF' : font.name
        return [name, await loadFace(name, assets.resolve(`font/${filename}`))] as const
      })),
      Promise.all(Object.entries(paths).map(async ([key, path]) => {
        const url = assets.resolve(path)
        return [key, await cached(fixedImages, url, () => platform.loadImage(url))] as const
      })),
      data.artwork ? loadPhoto(data.artwork) : undefined,
      data.foilImage && data.foilOpacity > 0 ? loadPhoto(data.foilImage) : undefined,
    ])
    const aliases = Object.fromEntries(fontEntries)
    const fontMap = Object.fromEntries(Object.entries(original.style.fontMap).map(([key, value]) => [
      key, value.split(',').map(part => aliases[part.trim()] ?? part.trim()).join(', '),
    ]))
    const files = Object.fromEntries(imageEntries)
    if (artwork) files.pic = artwork
    if (foil) files.foil = foil
    return { config: { ...original, style: { ...original.style, fontMap } }, files }
  }
}

export function paintYugioh<Image>(canvas: RasterCanvas, value: YugiohData, prepared: PreparedYugioh<Image>) {
  paintLegacy(canvas, toLegacy(value), prepared.files, {
    config: prepared.config, lang: value.language, holo: value.hologram,
    passwordSwitch: value.showPassword, cardbagSwitch: value.showSetCode, color: value.nameColor,
    outlineColor: value.outlineColor, outlineWidth: value.outlineWidth,
    flash: value.foilOpacity, flashImg: prepared.files.foil,
  })
}

export const goldNameColor = '#fbd705'

export function hasGoldName(value: YugiohData) {
  const color = value.nameColor.trim().toLowerCase()
  return color === goldNameColor || color === 'gold' || color === '#ffd700'
}

/** Masks for interactive lighting in the same coordinate space as the flat card. */
export function paintReflectionMasks(
  gold: CanvasRenderingContext2D, holo: CanvasRenderingContext2D,
  value: YugiohData, prepared: PreparedYugioh,
) {
  gold.clearRect(0, 0, yugiohSize.width, yugiohSize.height)
  holo.clearRect(0, 0, yugiohSize.width, yugiohSize.height)
  const style = prepared.config.style
  if (hasGoldName(value)) {
    const name = style.name
    const family = style.fontMap[name.font] || name.font
    gold.fillStyle = '#ffffff'
    gold.textBaseline = 'middle'
    gold.font = `${name.fontSize}px ${family}`
    gold.fillText(value.name, ...name.position, name.maxWidth)
  }
  if (value.hologram && prepared.files.holo) {
    holo.drawImage(prepared.files.holo, ...style.holo.position, ...style.holo.size)
  }
}
