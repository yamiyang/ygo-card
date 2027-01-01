import { expect, test } from '@playwright/test'

test.use({
  viewport: { width: 1360, height: 900 },
  reducedMotion: 'no-preference',
  launchOptions: { args: ['--enable-unsafe-swiftshader'] },
})

async function finishes(page) {
  return page.evaluate(() => {
    const canvas = document.querySelector('canvas')
    const sample = document.createElement('canvas')
    sample.width = canvas.width
    sample.height = canvas.height
    const ctx = sample.getContext('2d')
    ctx.drawImage(canvas, 0, 0)

    // Use separate regions so a change to the card silhouette alone cannot
    // satisfy the assertions for either reflective finish.
    const name = ctx.getImageData(265, 160, 220, 80).data
    const stamp = ctx.getImageData(633, 737, 95, 70).data
    let goldGlint = 0
    let holoGlint = 0
    let pose = 0
    for (let i = 0; i < name.length; i += 4) {
      const [r, g, b] = name.subarray(i, i + 3)
      if (r > 220 && r < 255 && g > 190 && g > 0.83 * r && g - b > 45) {
        goldGlint = Math.max(goldGlint, b)
      }
      pose = (Math.imul(pose, 31) + r + 3 * g + 7 * b) >>> 0
    }
    for (let i = 0; i < stamp.length; i += 4) {
      const [r, g, b] = stamp.subarray(i, i + 3)
      if (r < 245 && g < 245 && b > Math.max(r, g) + 9 && g > 140) holoGlint++
    }
    return { pose, goldGlint, holoGlint }
  })
}

test('mouse tilt illuminates the gold lettering and holo and returns to the flat card', async ({ page }) => {
  await page.goto('/')
  await page.waitForFunction(() => document.querySelector('canvas').motmotSemantics
    ?.snapshot().items.some(item => item.name === '导出 PNG' && !item.disabled))
  const flat = await finishes(page)
  await page.mouse.move(635, 275)
  await expect.poll(async () => (await finishes(page)).goldGlint).toBeGreaterThan(flat.goldGlint + 25)
  await expect.poll(async () => (await finishes(page)).holoGlint).toBeGreaterThan(flat.holoGlint + 10)
  expect((await finishes(page)).pose).not.toBe(flat.pose)

  await page.mouse.move(40, 40)
  await expect.poll(() => finishes(page)).toEqual(flat)

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.mouse.move(635, 275)
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  expect(await finishes(page)).toEqual(flat)
})

async function silhouette(page) {
  return page.evaluate(() => {
    const sample = document.createElement('canvas')
    sample.width = 580
    sample.height = 730
    const ctx = sample.getContext('2d')
    ctx.drawImage(document.querySelector('canvas'), 180, 110, 580, 730, 0, 0, 580, 730)
    const pixels = ctx.getImageData(0, 0, 580, 730).data
    const edge = { left: 580, right: -1, top: 730, bottom: -1 }
    for (let y = 0; y < 730; y++) {
      for (let x = 0; x < 580; x++) {
        if (pixels[(y * 580 + x) * 4 + 1] >= 215) continue
        edge.left = Math.min(edge.left, x)
        edge.right = Math.max(edge.right, x)
        edge.top = Math.min(edge.top, y)
        edge.bottom = Math.max(edge.bottom, y)
      }
    }
    return edge
  })
}

test('the rotated frame can extend past the original rectangular preview bounds', async ({ page }) => {
  await page.goto('/')
  await page.waitForFunction(() => document.querySelector('canvas').motmotSemantics
    ?.snapshot().items.some(item => item.name === '导出 PNG' && !item.disabled))
  const flat = await silhouette(page)

  await page.mouse.move(690, 145)
  await expect.poll(async () => {
    const tilt = await silhouette(page)
    return tilt.right > flat.right + 5 && tilt.bottom > flat.bottom + 5
  }).toBe(true)

  await page.mouse.move(250, 790)
  await expect.poll(async () => {
    const tilt = await silhouette(page)
    return tilt.left < flat.left - 5 && tilt.top < flat.top - 5
  }).toBe(true)
})
