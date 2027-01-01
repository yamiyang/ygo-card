import { expect, test } from '@playwright/test'
import { execFileSync } from 'node:child_process'

const sourceRoute = '/@fs' + new URL('../../source/', import.meta.url).pathname

const previousDrawer = execFileSync(
  'git', ['show', '56313b1:source/cardDrawer.js'], { encoding: 'utf8' },
)

test('old and new draw identical RGBA pixels at 1x and 2x', async ({ page }) => {
  await page.goto('/')
  const result = await page.evaluate(async ({ previous, root }) => {
    const [{ createYugiohTemplate, fromLegacy }, { renderTemplate }, { resolveYugiohAsset }, { default: OldData }] =
      await Promise.all([
        import('/packages/yugioh/src/index.ts'), import('/packages/template/src/index.tsx'),
        import('/site/assets.ts'), import(root + 'cardData.js'),
      ])
    const OriginalDrawer = (await import(URL.createObjectURL(new Blob([previous], { type: 'text/javascript' })))).default
    const OldFiles = (await import(root + 'cardFile.js')).default
    const { transType } = await import(root + 'lib/variation.js')
    const legacyConfigs = {
      cn: (await import(root + 'config/defaultConfig.js')).default,
      cnSimplify: (await import(root + 'config/cnSimplifyConfig.js')).default,
      jp: (await import(root + 'config/defaultJpConfig.js')).default,
      jpNotation: (await import(root + 'config/jpWithNotationConfig.js')).default,
      en: (await import(root + 'config/defaultEnConfig.js')).default,
    }
    const artwork = document.createElement('canvas')
    artwork.width = 63
    artwork.height = 57
    const art = artwork.getContext('2d')
    art.fillStyle = '#27766c'
    art.fillRect(0, 0, 63, 57)
    art.fillStyle = '#eec67f'
    art.beginPath()
    art.arc(17, 22, 12, 0, Math.PI * 2)
    art.fill()
    const artworkUrl = artwork.toDataURL()
    const artworkImage = new Image()
    artworkImage.src = artworkUrl
    await artworkImage.decode()

    const base = {
      name: '星野信使・試作一號', desc: '①：星の使いが帰る。　（光）\n②：遠い空を渡るたび、星が輝く。',
      type: 'monster', type2: 'xg', type3: '', type4: '',
      attack: 1600, defend: 1200, level: 4, race: 'spellcaster', attribute: 'light',
      _id: '00027410', cardbag: 'TEST-001', copyright: 'KINYO',
    }
    const cases = [
      ['effect', 'cn', {}], ['normal', 'cn', { type2: 'tc' }],
      ['fusion', 'cn', { type2: 'rh' }], ['ritual', 'cn', { type2: 'ys' }],
      ['synchro', 'jp', { type2: 'tt' }], ['xyz', 'cnSimplify', { type2: 'cl' }],
      ['pendulum', 'cn', { type3: 'lb', lb_num: 5, lb_desc: '此卡在灵摆区域存在。' }],
      ['link', 'jpNotation', { type2: 'lj', defend: 0x144 }],
      ['spell', 'cn', { type: 'spell', type2: 'sg' }],
      ['trap', 'cn', { type: 'trap', type2: 'fj' }],
      ['token', 'cn', { type2: 'tk' }],
      ['english', 'en', { name: 'A messenger of the stars traveling beyond the horizon',
        desc: 'During your turn, look toward the furthest star. When the last light fades, this traveler returns to a quiet place. '.repeat(5) }],
    ]
    const loadedFonts = new Set()
    const template = createYugiohTemplate({ resolve: resolveYugiohAsset })
    const results = []
    for (const [name, lang, changes] of cases) {
      const raw = { ...base, ...changes }
      const options = { holo: true, passwordSwitch: true, cardbagSwitch: true }
      const next = fromLegacy(raw, { ...options, lang, artwork: artworkUrl })
      const config = legacyConfigs[lang]
      for (const [family, font] of Object.entries(config.fonts)) {
        if (loadedFonts.has(family)) continue
        const path = font.name === 'cn_simplify.ttf' ? 'cn_simplify.TTF' : font.name
        const face = new FontFace(family, `url(${JSON.stringify(resolveYugiohAsset('font/' + path))})`)
        document.fonts.add(await face.load())
        loadedFonts.add(family)
      }
      window.__YGOCARDDATA__ = { fontMap: Object.fromEntries([...loadedFonts].map(key => [key, 3])) }
      const admin = {
        ...options, config, lang, moldPath: 'fixture',
        data: undefined, canvas: document.createElement('canvas'),
      }
      admin.data = new OldData(transType(raw), admin)
      const dataLang = lang === 'cnSimplify' ? 'cn' : lang === 'jpNotation' ? 'jp' : lang
      admin.lang = dataLang
      const fileList = Object.getOwnPropertyDescriptor(OldFiles.prototype, 'fileList').get.call({ admin })
      admin.lang = lang
      const files = { pic: artworkImage }
      await Promise.all(Object.entries(fileList).map(async ([key, path]) => {
        if (key === 'holo_flash') return
        const image = new Image()
        image.src = resolveYugiohAsset(path.slice('fixture/'.length))
        await image.decode()
        files[key] = image
      }))
      for (const scale of [1, 2]) {
        const canvas = await renderTemplate(template, next, scale)
        admin.size = [813 * scale, 1185 * scale]
        new OriginalDrawer(admin).draw(admin.data, files)
        const legacy = admin.canvas.getContext('2d').getImageData(0, 0, ...admin.size).data
        const actual = canvas.getContext('2d').getImageData(0, 0, ...admin.size).data
        let differences = 0
        for (let i = 0; i < legacy.length; i += 4) {
          if (legacy[i] !== actual[i] || legacy[i + 1] !== actual[i + 1]
            || legacy[i + 2] !== actual[i + 2] || legacy[i + 3] !== actual[i + 3]) differences++
        }
        results.push({ name, scale, differences })
      }
    }
    return results
  }, { previous: previousDrawer, root: sourceRoute })
  expect(result.filter(row => row.differences)).toEqual([])
  expect(result).toHaveLength(24)
})
