# @kinyo/yugioh

[简体中文](README_CN.md) · [SDK guide](kinyo/README.md) · [Development](CONTRIBUTING.md)

Build and render Yu-Gi-Oh! cards with Kinyo. Use the live editor, mount a card in a web app, or generate PNGs in Node.js.

## Rendered cards

The original demo gallery covers monster, spell, and trap cards.

<p>
  <img src="demo/黑魔术少女.jpg" alt="Dark Magician Girl, an Effect Monster" width="16%">
  <img src="demo/黑魔术师.jpg" alt="Dark Magician, a Normal Monster" width="16%">
  <img src="demo/死者苏生.jpg" alt="Monster Reborn, a Spell Card" width="16%">
  <img src="demo/神圣防护罩%20-反射镜力-.jpg" alt="Mirror Force, a Trap Card" width="16%">
  <img src="demo/元素英雄%20神·新宇侠.jpg" alt="Elemental HERO Divine Neos, a Fusion Monster" width="16%">
  <img src="demo/流天类星龙.jpg" alt="Shooting Quasar Dragon, a Synchro Monster" width="16%">
</p>

## Quick start

Use Node.js 22. From the repository root:

```sh
npm ci --prefix kinyo
npm run dev --prefix kinyo
```

Open the URL printed in the terminal. The form changes with the frame type. The editor supports artwork uploads, pointer-driven tilt, and reflections on gold lettering and the hologram. PNG exports default to 1626 × 2370. [See the editor screenshot](kinyo/docs/editor-preview.png).

## SDK

| Use case | API |
| --- | --- |
| Mount a card on a browser canvas | `mountYugioh(canvas, assets)` |
| Render a single PNG in Node.js | `render(data, { assetRoot })` |
| Render several cards in Node.js | `createYugiohRenderer({ assetRoot })` |
| Compose a card and form in Kinyo | `YugiohCard` and `YugiohForm` |

`@kinyo/template` provides the template contract, mounting, and editor. `@kinyo/yugioh` contains the card data, form, and artwork renderer. Both packages can be built from this repository. Node.js renders the same Kinyo card component in headless Chromium. See the [SDK guide](kinyo/README.md) for examples and asset setup.

### Render several cards in Node.js

Build the SDK and install Chromium from `kinyo/`:

```sh
npm run build:packages
npx playwright install chromium
```

Run this example from `kinyo/` to write two PNGs using one renderer:

```js
import { writeFile } from 'node:fs/promises'
import { createYugiohRenderer, defaultYugiohData } from '@kinyo/yugioh/node'

const renderer = await createYugiohRenderer({ assetRoot: '../source/mold' })
const examples = [
  { file: 'monster.png', name: 'Star Messenger', frame: 'effect' },
  { file: 'spell.png', name: 'Starlit Passage', frame: 'spell' },
]

try {
  for (const { file, ...card } of examples) {
    const png = await renderer.render({
      ...defaultYugiohData(),
      ...card,
      language: 'en',
      description: 'Look toward the furthest star.',
    })
    await writeFile(file, png)
  }
} finally {
  await renderer.close()
}
```

## Verification

```sh
cd kinyo
npx playwright install chromium
npm run verify
```

The suite checks types, production builds, browser interactions, Node rendering, and pixel parity with the original painter. It compares 12 card fixtures at both 1× and 2× in the same rendering environment.

The original `ygo-card` and `ygo-card-node` entry points remain available. See the [legacy quick start](LEGACY.md) and [legacy API reference](DOC.md) for the original SDK and its YDK, database, and deck PDF helpers.
