import { realpath, readFile } from 'node:fs/promises'
import { extname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas'
import { resolveYugiohData, type YugiohInput } from './data.js'
import { createResourceLoader, yugiohSize } from './render.js'
import { paintYugioh } from './card.js'

export { fromLegacy, type YugiohInput, type LegacyYugiohInput, type ModernYugiohInput, type YugiohData, type LegacyOptions } from './data.js'

const bundledAssets = fileURLToPath(new URL('./assets/', import.meta.url))
const fontFamilies = new Map<string, string>()
const mimeTypes: Readonly<Record<string, string>> = {
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.gif': 'image/gif', '.webp': 'image/webp',
}

export interface YugiohRendererOptions {
  assetRoot?: string
}

export interface YugiohRenderOptions {
  scale?: number
  artworkPath?: string
}

async function localArtwork(path: string) {
  const mime = mimeTypes[extname(path).toLowerCase()]
  if (!mime) throw new Error('Unsupported artwork format')
  return `data:${mime};base64,${(await readFile(path)).toString('base64')}`
}

/** Reuse decoded images and registered fonts across native Canvas renders. */
export async function createYugiohRenderer(options: YugiohRendererOptions = {}) {
  const root = await realpath(options.assetRoot ?? bundledAssets)
  const prepare = createResourceLoader({ resolve: path => resolve(root, path) }, {
    loadImage: path => loadImage(path),
    async loadArtwork(url) {
      if (!/^https?:\/\/|^data:image\//i.test(url)) {
        throw new Error('Use the artworkPath option for a local image file')
      }
      return loadImage(url)
    },
    async loadFont(path, alias) {
      const existing = fontFamilies.get(path)
      if (existing) return existing
      if (!GlobalFonts.registerFromPath(path, alias)) throw new Error(`Failed to load font: ${path}`)
      fontFamilies.set(path, alias)
      return alias
    },
  })
  let queue = Promise.resolve()
  let closed = false

  return {
    render(value: YugiohInput, renderOptions: YugiohRenderOptions = {}): Promise<Buffer> {
      if (closed) return Promise.reject(new Error('Yu-Gi-Oh renderer is closed'))
      const { scale = 2, artworkPath } = renderOptions
      if (!Number.isFinite(scale) || scale <= 0) return Promise.reject(new RangeError('Invalid output scale'))
      const snapshot = resolveYugiohData(structuredClone(value))
      const task = queue.then(async () => {
        if (artworkPath) snapshot.artwork = await localArtwork(artworkPath)
        const resources = await prepare(snapshot)
        const canvas = createCanvas(
          Math.max(1, Math.round(yugiohSize.width * scale)),
          Math.max(1, Math.round(yugiohSize.height * scale)),
        )
        paintYugioh(canvas, snapshot, resources)
        return canvas.encode('png')
      })
      queue = task.then(() => {}, () => {})
      return task
    },
    close() {
      closed = true
      return queue
    },
  }
}

export async function render(
  value: YugiohInput, options: YugiohRendererOptions & YugiohRenderOptions = {},
) {
  const renderer = await createYugiohRenderer(options)
  try {
    return await renderer.render(value, options)
  } finally {
    await renderer.close()
  }
}
