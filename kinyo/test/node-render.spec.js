import { expect, test } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { createYugiohRenderer } from '@kinyo/yugioh/node'

async function decode(png) {
  const image = await loadImage(png)
  const ctx = createCanvas(image.width, image.height).getContext('2d')
  ctx.drawImage(image, 0, 0)
  return ctx
}

test('the Node SDK draws frames, artwork, and card names directly on native Canvas', async ({}, info) => {
  const artwork = createCanvas(24, 24)
  const art = artwork.getContext('2d')
  art.fillStyle = '#22987b'
  art.fillRect(0, 0, artwork.width, artwork.height)
  const artworkPath = info.outputPath('artwork.png')
  await mkdir(dirname(artworkPath), { recursive: true })
  await writeFile(artworkPath, await artwork.encode('png'))

  const renderer = await createYugiohRenderer()
  const value = { language: 'en', name: 'Star Messenger', hologram: true }
  try {
    const [one, failed, two] = await Promise.allSettled([
      renderer.render(value, { scale: 1, artworkPath }),
      renderer.render({ ...value, attribute: 'missing-test-asset' }, { scale: 1 }),
      renderer.render(value, { scale: 2, artworkPath }),
    ])
    expect(one.status).toBe('fulfilled')
    expect(failed.status).toBe('rejected')
    expect(two.status).toBe('fulfilled')
    expect([one.value.readUInt32BE(16), one.value.readUInt32BE(20)]).toEqual([813, 1185])
    expect([two.value.readUInt32BE(16), two.value.readUInt32BE(20)]).toEqual([1626, 2370])

    const ctx = await decode(one.value)
    expect([...ctx.getImageData(200, 360, 1, 1).data]).toEqual([34, 152, 123, 255])
    expect(ctx.getImageData(25, 40, 1, 1).data[3]).toBe(255)
    const renamed = await decode(await renderer.render({ ...value, name: 'Moon Courier' }, { scale: 1, artworkPath }))
    const region = [60, 55, 600, 85]
    expect(Buffer.from(ctx.getImageData(...region).data))
      .not.toEqual(Buffer.from(renamed.getImageData(...region).data))
  } finally {
    await renderer.close()
  }
  await expect(renderer.render({ name: 'Closed' })).rejects.toThrow('closed')
})

test('original type fields and the types tuple produce the same card as modern data', async () => {
  const renderer = await createYugiohRenderer()
  const modern = {
    name: 'Star Messenger', language: 'en', frame: 'effect', pendulum: true, extraTrait: 'tz',
    pendulumScale: 4, pendulumEffect: 'Pendulum effect.', description: 'Monster effect.',
    attack: '1600', defense: '1200', hologram: true,
  }
  const details = {
    name: modern.name, lang: 'en', lb_number: 4, lb_desc: modern.pendulumEffect,
    desc: modern.description, attack: 1600, defend: 1200,
  }
  try {
    const expected = await renderer.render(modern, { scale: 1 })
    expect(await renderer.render({
      ...details, type: 'monster', type2: 'effect', type3: 'pendulum', type4: 'tuner',
    }, { scale: 1 })).toEqual(expected)
    expect(await renderer.render({
      ...details, types: ['monster', 'xg', 'lb', 'tz'],
    }, { scale: 1 })).toEqual(expected)

    const spell = { name: 'Star Passage', language: 'en', frame: 'spell', subtype: 'sg', hologram: true }
    expect(await renderer.render({
      name: spell.name, lang: 'en', type: 'spell', type2: 'quick-play',
    }, { scale: 1 })).toEqual(await renderer.render(spell, { scale: 1 }))
  } finally {
    await renderer.close()
  }
})
