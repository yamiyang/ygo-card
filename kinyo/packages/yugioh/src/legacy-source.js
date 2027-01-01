import CardData from '../../../../source/cardData.js'
import CardDrawer from '../../../../source/cardDrawer.js'
import cn from '../../../../source/config/defaultConfig.js'
import cnSimplify from '../../../../source/config/cnSimplifyConfig.js'
import jp from '../../../../source/config/defaultJpConfig.js'
import jpNotation from '../../../../source/config/jpWithNotationConfig.js'
import en from '../../../../source/config/defaultEnConfig.js'
import { transType, variation } from '../../../../source/lib/variation.js'

export { transType, variation }
export const configs = { cn, cnSimplify, jp, jpNotation, en }

export function paintLegacy(canvas, values, files, options) {
  const admin = {
    ...options,
    canvas,
    size: [canvas.width, canvas.height],
    cardFile: { update() {} },
  }
  const card = new CardData(values, admin, options.color)
  card.outlineWidth = options.outlineWidth
  card.flash = options.flash
  const drawingData = Object.create(card, { outlineColor: { value: options.outlineColor } })
  new CardDrawer(admin, () => true).draw(drawingData, files)
}
