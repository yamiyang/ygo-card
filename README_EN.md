# ygo-card

[简体中文](README.md) · [SDK guide](kinyo/README.md) · [Development](CONTRIBUTING.md)

Build and render Yu-Gi-Oh! cards with Kinyo. Use the live editor, mount a card in a web app, or generate PNGs in Node.js.

![Card editor with a live preview on the left and form on the right](kinyo/docs/editor-preview.png)

## Quick start

Use Node.js 22. From the repository root:

```sh
npm ci --prefix kinyo
npm run dev --prefix kinyo
```

Open the URL printed in the terminal. The form changes with the frame type. The editor supports artwork uploads, pointer-driven tilt, and reflections on gold lettering and the hologram. PNG exports default to 1626 × 2370.

## SDK

| Use case | API |
| --- | --- |
| Mount a card on a browser canvas | `mountYugioh(canvas, assets)` |
| Render a single PNG in Node.js | `render(data, { assetRoot })` |
| Render several cards in Node.js | `createYugiohRenderer({ assetRoot })` |
| Compose a card and form in Kinyo | `YugiohCard` and `YugiohForm` |

`@kinyo/template` provides the template contract, mounting, and editor. `@kinyo/yugioh` contains the card data, form, and artwork renderer. Both packages can be built from this repository. Node.js renders the same Kinyo card component in headless Chromium. See the [SDK guide](kinyo/README.md) for examples and asset setup.

## Verification

```sh
cd kinyo
npx playwright install chromium
npm run verify
```

The suite checks types, production builds, browser interactions, Node rendering, and pixel parity with the original painter. It compares 12 card fixtures at both 1× and 2× in the same rendering environment.

The original `ygo-card` and `ygo-card-node` entry points remain available. See the [legacy quick start](LEGACY.md) and [legacy API reference](DOC.md) for the original SDK and its YDK, database, and deck PDF helpers.
