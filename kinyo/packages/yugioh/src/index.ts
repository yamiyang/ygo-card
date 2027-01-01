import { defineTemplate, mountTemplate, rasterView } from '@kinyo/template'
import { defaultYugiohData, type YugiohData } from './data.js'
import { paintYugioh, resourceLoader, yugiohSize, type PreparedYugioh, type YugiohAssets } from './render.js'
import { YugiohForm } from './form.js'

export { defaultYugiohData, fromLegacy, type YugiohData, type LegacyOptions, type Frame, type Language } from './data.js'
export { assetDirectory, goldNameColor, paintReflectionMasks, yugiohSize, type YugiohAssets, type PreparedYugioh } from './render.js'
export { YugiohForm } from './form.js'

export const YugiohCard = rasterView<YugiohData, PreparedYugioh>(yugiohSize, paintYugioh)

export function createYugiohTemplate(assets: YugiohAssets) {
  const template = defineTemplate({
    id: 'yugioh', label: '游戏王制卡', version: 1, size: yugiohSize,
    defaults: defaultYugiohData,
    Form: YugiohForm, Render: YugiohCard,
    prepare: resourceLoader(assets),
  })
  return { ...template, paint: paintYugioh }
}

export function mountYugioh(canvas: HTMLCanvasElement, assets: YugiohAssets, options?: { scale?: number }) {
  return mountTemplate(canvas, createYugiohTemplate(assets), options)
}
