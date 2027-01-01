# @kinyo/yugioh

Render a Yu-Gi-Oh! card to PNG in Node.js with Kinyo.

## Install

Use Node.js 22.

```sh
npm install @kinyo/yugioh playwright
npx playwright install chromium
```

## Render one card

Save as `card.mjs` and run `node card.mjs`.

```js
import { writeFile } from 'node:fs/promises'
import { defaultYugiohData, render } from '@kinyo/yugioh/node'

const png = await render({
  ...defaultYugiohData(),
  name: 'Star Messenger',
  language: 'en',
  frame: 'effect',
  description: 'A traveler who carries messages between the stars.',
})

await writeFile('card.png', png)
```

`render()` returns a PNG `Buffer` at 1626 × 2370 by default. Frames and fonts are bundled. To add artwork from disk, pass `{ artworkPath: './artwork.png' }` as the second argument.

[Card parameters and allowed values](kinyo/docs/card-data.md) · [Browser and batch rendering](kinyo/README.md) · [简体中文](README_CN.md)
