import { cardAssetPaths } from './face.js'
import { paintCard } from './painter.js'
import { cardProfile } from './profiles.js'
import { resolveFont } from './typography.js'
import type { CardImages, CardProfile, RasterCanvas } from './painter-types.js'
import { attributes, isMonster, type YugiohData } from './data.js'

export const yugiohSize = { width: 813, height: 1185 }

export interface YugiohAssets {
  resolve: (path: string) => string
}

export interface PreparedYugioh<Image = HTMLImageElement> {
  config: CardProfile
  files: CardImages<Image>
}

interface ResourcePlatform<Image> {
  loadImage(url: string): Promise<Image>
  loadArtwork?(url: string): Promise<Image>
  loadFont(url: string, family: string): Promise<string>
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
    if (isMonster(data.frame) && !attributes.includes(data.attribute)) throw new Error('Invalid monster attribute')
    const original = cardProfile(data.language)
    const paths = cardAssetPaths(data)

    const [fontEntries, imageEntries, artwork, foil] = await Promise.all([
      Promise.all(Object.entries(original.fonts).map(async ([name, filename]) =>
        [name, await loadFace(name, assets.resolve(`font/${filename}`))] as const)),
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
    const files: CardImages<Image> = Object.fromEntries(imageEntries)
    if (artwork) files.artwork = artwork
    if (foil) files.foil = foil
    return { config: { ...original, style: { ...original.style, fontMap } }, files }
  }
}

export function paintYugioh<Image>(canvas: RasterCanvas, value: YugiohData, prepared: PreparedYugioh<Image>) {
  paintCard(canvas, value, prepared.config, prepared.files)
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
    const title = style.title
    const family = resolveFont(style, title.font)
    gold.fillStyle = '#ffffff'
    gold.textBaseline = 'middle'
    gold.font = `${title.fontSize}px ${family}`
    gold.fillText(value.name, ...title.position, title.maxWidth)
  }
  if (value.hologram && prepared.files.holo) {
    holo.drawImage(prepared.files.holo, ...style.holo.position, ...style.holo.size)
  }
}
