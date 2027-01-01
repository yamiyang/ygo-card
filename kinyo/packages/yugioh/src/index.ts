import { defineTemplate, mountTemplate, rasterView } from '@kinyo/template'
import { emptyCard, resolveYugiohData, type YugiohInput, type YugiohData } from './data.js'
import { paintYugioh, resourceLoader, yugiohSize, type PreparedYugioh, type YugiohAssets } from './render.js'
import { YugiohForm } from './form.js'

export { fromLegacy, type YugiohInput, type LegacyYugiohInput, type ModernYugiohInput, type YugiohData, type LegacyOptions, type Frame, type Language } from './data.js'
export { goldNameColor, paintReflectionMasks, yugiohSize, type YugiohAssets, type PreparedYugioh } from './render.js'
export { YugiohForm } from './form.js'

export const YugiohCard = rasterView<YugiohInput, PreparedYugioh>(
  yugiohSize, (canvas, value, resources) => paintYugioh(canvas, resolveYugiohData(value), resources),
)

export function createYugiohTemplate(assets: string | YugiohAssets = './yugioh-assets') {
  const resolver = typeof assets === 'string'
    ? { resolve: (path: string) => `${assets.replace(/\/$/, '')}/${path}` }
    : assets
  const prepareResources = resourceLoader(resolver)
  const prepare = (value: YugiohInput) => prepareResources(resolveYugiohData(value))
  const template = defineTemplate<YugiohData, PreparedYugioh>({
    id: 'yugioh', label: '游戏王制卡', version: 1, size: yugiohSize,
    defaults: emptyCard,
    Form: YugiohForm, Render: YugiohCard,
    prepare,
  })
  return { ...template, prepare, Render: YugiohCard, paint: paintYugioh }
}

export interface YugiohBrowserOptions {
  assets?: string | YugiohAssets
  scale?: number
}

const defaultTemplate = createYugiohTemplate()

export function mount(canvas: HTMLCanvasElement, options: YugiohBrowserOptions = {}) {
  const template = options.assets === undefined ? defaultTemplate : createYugiohTemplate(options.assets)
  const mounted = mountTemplate(canvas, template, { scale: options.scale })
  return { ...mounted, render: (value: YugiohInput) => mounted.render(resolveYugiohData(value)) }
}

export async function render(canvas: HTMLCanvasElement, value: YugiohInput, options?: YugiohBrowserOptions) {
  const mounted = mount(canvas, options)
  try {
    await mounted.render(value)
    return canvas
  } finally {
    mounted.unmount()
  }
}
