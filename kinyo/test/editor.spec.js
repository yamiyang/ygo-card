import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'

async function clickControl(page, name, role) {
  await page.waitForFunction(({ name, role }) => document.querySelector('canvas').motmotSemantics
    ?.snapshot().items.some(item => item.name === name && item.role === role && !item.disabled), { name, role })
  const bounds = await page.evaluate(({ name, role }) => document.querySelector('canvas').motmotSemantics
    .snapshot().items.find(item => item.name === name && item.role === role).bounds, { name, role })
  await page.mouse.click(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2)
}

async function hasControl(page, name, role) {
  return page.evaluate(({ name, role }) => document.querySelector('canvas').motmotSemantics
    .snapshot().items.some(item => item.name === name && item.role === role), { name, role })
}

test('Kinyo edits a card, switches its business form and downloads a PNG', async ({ page }) => {
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('/')
  await page.waitForFunction(() => document.querySelector('canvas').motmotSemantics
    ?.snapshot().items.some(item => item.name === '导出 PNG' && !item.disabled))
  const cardRegion = { x: 205, y: 150, width: 380, height: 110 }
  const before = await page.screenshot({ clip: cardRegion })
  await clickControl(page, '卡名', 'textbox')
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.insertText('新的卡名')
  await expect.poll(async () => (await page.screenshot({ clip: cardRegion })).equals(before)).toBe(false)

  await clickControl(page, '卡框', 'combobox')
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect.poll(() => hasControl(page, '链接箭头 左上', 'button')).toBe(true)
  await expect.poll(() => hasControl(page, '守备力', 'textbox')).toBe(false)
  await clickControl(page, '链接箭头 左上', 'button')
  await expect.poll(() => hasControl(page, 'LINK-1', 'text')).toBe(true)

  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'), clickControl(page, '上传卡图', 'button'),
  ])
  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 8
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#00bfa5'
    ctx.fillRect(0, 0, 8, 8)
    return canvas.toDataURL().split(',')[1]
  })
  await chooser.setFiles({ name: 'fixture.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') })
  await expect.poll(() => hasControl(page, '移除', 'button')).toBe(true)

  const [download] = await Promise.all([
    page.waitForEvent('download'), clickControl(page, '导出 PNG', 'button'),
  ])
  const bytes = await readFile(await download.path())
  expect(download.suggestedFilename()).toBe('yugioh.png')
  expect(bytes.readUInt32BE(16)).toBe(1626)
  expect(bytes.readUInt32BE(20)).toBe(2370)

  expect(errors).toEqual([])
})

test('the compact layout can reach both the preview and the template form', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 760 })
  await page.goto('/')
  await expect.poll(() => hasControl(page, '卡名', 'textbox').catch(() => false)).toBe(true)
  await page.mouse.move(185, 650)
  await page.mouse.wheel(0, 1480)
  await expect.poll(() => hasControl(page, '版权文字', 'textbox')).toBe(true)
})

test('the header stays centered and exposes the Kinyo and GitHub links', async ({ page }) => {
  await page.addInitScript(() => {
    window.openedLinks = []
    window.open = url => { window.openedLinks.push(url); return null }
  })
  await page.goto('/')
  for (const width of [1200, 390, 320]) {
    await page.setViewportSize({ width, height: 760 })
    await expect.poll(() => page.evaluate(() => {
      const items = document.querySelector('canvas').motmotSemantics?.snapshot().items
      const badge = items?.find(item => item.name === '游戏王' && item.role === 'text')
      return badge && Math.abs(badge.bounds.x + badge.bounds.width / 2 - innerWidth / 2)
    })).toBeLessThanOrEqual(1)
    expect(await hasControl(page, '生日贺卡', 'button')).toBe(false)
  }
  await clickControl(page, 'Kinyo 官网', 'link')
  await clickControl(page, 'GitHub 仓库', 'link')
  expect(await page.evaluate(() => window.openedLinks)).toEqual([
    'https://yamiyang.github.io/kinyo/',
    'https://github.com/yamiyang/ygo-card',
  ])
})

test('the browser mount keeps one Kinyo instance and commits the newest update', async ({ page }) => {
  await page.goto('/')
  const result = await page.evaluate(async () => {
    const [{ mount: attach, render }, { resolveYugiohAsset }] = await Promise.all([
      import('/packages/yugioh/src/index.ts'), import('/site/assets.ts'),
    ])
    const data = { name: '初始卡名' }
    const canvas = document.createElement('canvas')
    const options = { assets: { resolve: resolveYugiohAsset } }
    const standalone = await render(canvas, data, options)
    const standalonePixel = standalone.getContext('2d').getImageData(25, 40, 1, 1).data[3]
    const mount = attach(canvas, options)
    const first = await mount.render(data)
    const initial = canvas.toDataURL()
    const updates = await Promise.all([
      mount.render({ ...data, name: '过时的更新' }),
      mount.render({ ...data, name: '最新的更新' }),
    ])
    const updated = initial !== canvas.toDataURL()
    mount.unmount()
    const replacement = attach(canvas, options)
    try {
      await replacement.render({ ...data, name: '最新的更新' })
      return { first, updates, updated, standalonePixel }
    } finally {
      replacement.unmount()
    }
  })
  expect(result).toEqual({ first: true, updates: [false, true], updated: true, standalonePixel: 255 })
})
