import { expect, test } from '@playwright/test'
import { fileURLToPath } from 'node:url'
import { createYugiohRenderer, defaultYugiohData } from '@kinyo/yugioh/node'

const assetRoot = fileURLToPath(new URL('../../source/mold/', import.meta.url))

test('the Node SDK renders the same PNG pixels as the mounted Kinyo component', async ({ page }) => {
  const renderer = await createYugiohRenderer({ assetRoot })
  try {
    const value = { ...defaultYugiohData(), language: 'jp', hologram: true, nameColor: '#fbd705' }
    const [one, failed, two] = await Promise.allSettled([
      renderer.render(value, { scale: 1 }),
      renderer.render({ ...value, attribute: 'missing-test-asset' }, { scale: 1 }),
      renderer.render(value, { scale: 2 }),
    ])
    expect(one.status).toBe('fulfilled')
    expect(failed.status).toBe('rejected')
    expect(two.status).toBe('fulfilled')
    expect(one.value.readUInt32BE(16)).toBe(813)
    expect(two.value.readUInt32BE(20)).toBe(2370)

    await page.goto('/')
    const differences = await page.evaluate(async ({ value, frames }) => {
      const { mountYugioh } = await import('/packages/yugioh/src/index.ts')
      const { resolveYugiohAsset } = await import('/site/assets.ts')
      return Promise.all(frames.map(async ({ scale, data }) => {
        const actual = document.createElement('canvas')
        const expected = document.createElement('canvas')
        const mount = mountYugioh(expected, { resolve: resolveYugiohAsset }, { scale })
        try {
          await mount.render(value)
          const image = new Image()
          image.src = 'data:image/png;base64,' + data
          await image.decode()
          actual.width = image.width
          actual.height = image.height
          const ctx = actual.getContext('2d')
          ctx.drawImage(image, 0, 0)
          const a = ctx.getImageData(0, 0, actual.width, actual.height).data
          const b = expected.getContext('2d').getImageData(0, 0, expected.width, expected.height).data
          if (a.length !== b.length) return -1
          let differences = 0
          for (let offset = 0; offset < a.length; offset += 4) {
            if (a[offset] !== b[offset] || a[offset + 1] !== b[offset + 1]
              || a[offset + 2] !== b[offset + 2] || a[offset + 3] !== b[offset + 3]) differences++
          }
          return differences
        } finally {
          mount.unmount()
        }
      }))
    }, { value, frames: [one.value, two.value].map((png, i) => ({ scale: i + 1, data: png.toString('base64') })) })
    expect(differences).toEqual([0, 0])
  } finally {
    await renderer.close()
  }
  await expect(renderer.render(defaultYugiohData())).rejects.toThrow('closed')
})
