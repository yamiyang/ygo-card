import { realpath, readFile } from 'node:fs/promises'
import { extname, isAbsolute, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { LaunchOptions, Route } from 'playwright'
import type { YugiohData } from './data'

export { defaultYugiohData, fromLegacy, type YugiohData, type LegacyOptions } from './data'

const origin = 'https://kinyo-render.invalid'
const bundledMold = fileURLToPath(new URL('./mold/', import.meta.url))
const browserRuntime = fileURLToPath(new URL('./node-runtime.js', import.meta.url))
const mimeTypes: Readonly<Record<string, string>> = {
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.gif': 'image/gif', '.webp': 'image/webp',
  '.ttf': 'font/ttf', '.otf': 'font/otf',
}

export interface YugiohRendererOptions {
  assetRoot?: string
  launchOptions?: LaunchOptions
}

export interface YugiohRenderOptions {
  scale?: number
  artworkPath?: string
}

async function localArtwork(path: string) {
  const mime = mimeTypes[extname(path).toLowerCase()]
  if (!mime?.startsWith('image/')) throw new Error('Unsupported artwork format')
  return `data:${mime};base64,${(await readFile(path)).toString('base64')}`
}

async function serveAsset(route: Route, root: string) {
  const pathname = new URL(route.request().url()).pathname
  if (pathname === '/') {
    await route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Kinyo Yu-Gi-Oh renderer</title>' })
    return
  }

  let path: string
  let contentType: string
  try {
    if (!pathname.startsWith('/mold/')) throw new Error('Unknown route')
    path = await realpath(resolve(root, decodeURIComponent(pathname.slice('/mold/'.length))))
    const local = relative(root, path)
    if (!local || isAbsolute(local) || local === '..' || local.startsWith('..' + sep)) {
      throw new Error('Asset path is outside the mold directory')
    }
    const mime = mimeTypes[extname(path).toLowerCase()]
    if (!mime) throw new Error('Unsupported asset format')
    contentType = mime
  } catch {
    await route.fulfill({ status: 404 })
    return
  }
  await route.fulfill({ path, contentType })
}

/** Reuse one Chromium page and its loaded fonts across PNG renders. */
export async function createYugiohRenderer(options: YugiohRendererOptions = {}) {
  const root = await realpath(options.assetRoot ?? bundledMold)
  const { chromium } = await import('playwright')
  const browser = await chromium.launch({ headless: true, ...options.launchOptions })
  try {
    const context = await browser.newContext()
    await context.route(origin + '/**', route => serveAsset(route, root))
    const page = await context.newPage()
    await page.goto(origin + '/')
    await page.addScriptTag({ path: browserRuntime })
    let queue = Promise.resolve()
    let closing: Promise<void> | undefined

    return {
      render(value: YugiohData, renderOptions: YugiohRenderOptions = {}): Promise<Buffer> {
        if (closing) return Promise.reject(new Error('Yu-Gi-Oh renderer is closed'))
        const { scale = 2, artworkPath } = renderOptions
        const snapshot = structuredClone(value)
        const task = queue.then(async () => {
          if (artworkPath) snapshot.artwork = await localArtwork(artworkPath)
          const bytes = await page.evaluate(({ value, scale }) => {
            const runtime = globalThis as typeof globalThis & {
              renderKinyoYugioh: (value: YugiohData, scale: number) => Promise<string>
            }
            return runtime.renderKinyoYugioh(value, scale)
          }, { value: snapshot, scale })
          return Buffer.from(bytes, 'base64')
        })
        queue = task.then(() => {}, () => {})
        return task
      },
      close() {
        closing ??= queue.then(() => browser.close())
        return closing
      },
    }
  } catch (error) {
    await browser.close()
    throw error
  }
}

export async function render(
  value: YugiohData, options: YugiohRendererOptions & YugiohRenderOptions = {},
) {
  const renderer = await createYugiohRenderer(options)
  try {
    return await renderer.render(value, options)
  } finally {
    await renderer.close()
  }
}
