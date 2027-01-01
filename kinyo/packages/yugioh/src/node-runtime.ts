import { exportTemplate } from '@kinyo/template'
import { assetDirectory, createYugiohTemplate, type YugiohData } from './index'

const template = createYugiohTemplate(assetDirectory('/mold'))

const render = async (value: YugiohData, scale: number) => {
  const blob = await exportTemplate(template, value, scale)
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1])
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

Object.assign(globalThis, { renderKinyoYugioh: render })
