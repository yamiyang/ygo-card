import { defineTemplate, mountTemplate, rasterView } from '@kinyo/template'
import { emptyCard, resolveYugiohData, type YugiohInput, type YugiohData } from './data.js'
import { paintYugioh, resourceLoader, yugiohSize, type PreparedYugioh, type YugiohAssets } from './render.js'
import { YugiohForm } from './form.js'

export { fromLegacy, type YugiohInput, type YugiohData, type LegacyOptions, type Frame, type Language } from './data.js'
export { assetDirectory, goldNameColor, paintReflectionMasks, yugiohSize, type YugiohAssets, type PreparedYugioh } from './render.js'
export { YugiohForm } from './form.js'

export const YugiohCard = rasterView<YugiohInput, PreparedYugioh>(
  yugiohSize, (canvas, value, resources) => paintYugioh(canvas, resolveYugiohData(value), resources),
)

export function createYugiohTemplate(assets: YugiohAssets) {
  const prepareResources = resourceLoader(assets)
  const prepare = (value: YugiohInput) => prepareResources(resolveYugiohData(value))
  const template = defineTemplate<YugiohData, PreparedYugioh>({
    id: 'yugioh', label: '游戏王制卡', version: 1, size: yugiohSize,
    defaults: emptyCard,
    Form: YugiohForm, Render: YugiohCard,
    prepare,
  })
  return { ...template, prepare, Render: YugiohCard, paint: paintYugioh }
}

export function mountYugioh(canvas: HTMLCanvasElement, assets: YugiohAssets, options?: { scale?: number }) {
  const mount = mountTemplate(canvas, createYugiohTemplate(assets), options)
  return { ...mount, render: (value: YugiohInput) => mount.render(resolveYugiohData(value)) }
}
