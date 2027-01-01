# @kinyo/yugioh

Render Yu-Gi-Oh! cards on a browser canvas or export a PNG from Node.js with Kinyo.

<p>
  <img src="demo/黑魔术少女.jpg" alt="Dark Magician Girl, an Effect Monster" width="16%">
  <img src="demo/黑魔术师.jpg" alt="Dark Magician, a Normal Monster" width="16%">
  <img src="demo/死者苏生.jpg" alt="Monster Reborn, a Spell Card" width="16%">
  <img src="demo/神圣防护罩%20-反射镜力-.jpg" alt="Mirror Force, a Trap Card" width="16%">
  <img src="demo/元素英雄%20神·新宇侠.jpg" alt="Elemental HERO Divine Neos, a Fusion Monster" width="16%">
  <img src="demo/流天类星龙.jpg" alt="Shooting Quasar Dragon, a Synchro Monster" width="16%">
</p>

## Install

The first npm release is pending. The public registry does not yet serve `@kinyo/yugioh` or its peer `@kinyo/template`.

To run the examples now, use Node.js 22 and install both packages from source. Run these commands in your project directory:

```sh
git clone https://github.com/yamiyang/ygo-card.git
(cd ygo-card/kinyo && npm ci && npm run build:packages && npm pack --workspaces)
npm install ./ygo-card/kinyo/kinyo-template-0.1.0.tgz ./ygo-card/kinyo/kinyo-yugioh-0.1.0.tgz
```

## Prepare the browser assets

The installed package contains the card frames, fonts, and icons in `node_modules/@kinyo/yugioh/dist/assets/`. Copy that directory's contents into your site's static files, preserving subdirectories like `frame/` and `font/`. For example, if your site serves `public/` at its root, copy them into `public/yugioh-assets/`. The renderer looks under `./yugioh-assets/` relative to the page by default. If you serve the files at another URL, pass it as the `assets` option.

Node reads the bundled files directly. No static server is needed for Node rendering.

## Browser

Add `<canvas id="card"></canvas>` to your page, then run this JavaScript through your project's usual npm module setup. The example uses the card data from the original README.

```js
import { render } from '@kinyo/yugioh'

const data = {
  name: 'Ghost Ogre & Snow Rabbit',
  _id: '59438930',
  type: 'monster',
  type2: 'effect',
  type3: 'tuner',
  attribute: 'light',
  level: 3,
  race: 'Psychic',
  desc: 'When a monster on the field activates its effect, or when a Spell/Trap that is already face-up on the field activates its effect (Quick Effect): You can send this card from your hand or field to the GY; destroy that card on the field. You can only use this effect of "Ghost Ogre & Snow Rabbit" once per turn',
  attack: 0,
  defend: 1800,
};

const canvas = document.querySelector('#card')
render(canvas, data)
```

If you serve the card assets at a custom URL, pass `{ assets: '/static/card-assets' }` as the third argument. The promise resolves after the card has been drawn.

## Node.js

Run this JavaScript in a Node.js ES module to render the same card and write the PNG to disk:

```js
import { writeFile } from 'node:fs/promises'
import { render } from '@kinyo/yugioh/node'

const data = {
  name: 'Ghost Ogre & Snow Rabbit',
  _id: '59438930',
  type: 'monster',
  type2: 'effect',
  type3: 'tuner',
  attribute: 'light',
  level: 3,
  race: 'Psychic',
  desc: 'When a monster on the field activates its effect, or when a Spell/Trap that is already face-up on the field activates its effect (Quick Effect): You can send this card from your hand or field to the GY; destroy that card on the field. You can only use this effect of "Ghost Ogre & Snow Rabbit" once per turn',
  attack: 0,
  defend: 1800,
};

render(data).then(png => writeFile('card.png', png))
```

`render()` returns a PNG `Buffer` at 1626 × 2370 by default. Frames and fonts are bundled. To add artwork from disk, pass `{ artworkPath: './artwork.png' }` as the second argument.

## Card data

Pass a `YugiohInput` object to render a card. For the fields below, only `name` is required. The SDK also accepts the [original four type fields](#original-card-type-fields) directly.

### Identity, frame, and artwork

| Field | Values | Meaning |
| --- | --- | --- |
| `name` | String | Card name in the title area. |
| `description` | String | Rules or flavor text. Use `\n` for hard line breaks. |
| `artwork` | Image URL, data URL, or `''` | Card illustration. An empty string leaves the artwork area empty. Remote artwork must allow CORS if you export the canvas. For local files in Node, use the `artworkPath` render option. |
| `language` | `cn`, `cnSimplify`, `jp`, `jpNotation`, `en` | Traditional Chinese, Simplified Chinese, Japanese, Japanese with the reading-annotation font, or English. Selects font, layout, labels, and icons. It does not translate the supplied name or rules text. |
| `frame` | `normal`, `effect`, `ritual`, `fusion`, `synchro`, `xyz`, `link`, `token`, `spell`, `trap` | Main card frame. |
| `subtype` | See the next table | Spell or trap subtype and icon. Ignored on monsters. Defaults to `tc`. |

| Frame | Subtype values |
| --- | --- |
| `spell` | `tc` Normal, `ys` Ritual, `sg` Quick-Play, `zb` Equip, `cd` Field, `yx` Continuous |
| `trap` | `tc` Normal, `fj` Counter, `yx` Continuous |

### Monster fields

| Field | Values | Meaning |
| --- | --- | --- |
| `attribute` | `dark`, `light`, `earth`, `water`, `fire`, `wind`, `divine` | Monster attribute icon. |
| `race` | A type key such as `spellcaster`, `dragon`, `warrior`, or custom text | Monster type in the type line. Known keys use the selected language's label. Custom text is printed verbatim. |
| `trait` | See trait keys below | First extra monster trait. With a Pendulum frame this slot is used for the Pendulum type. |
| `extraTrait` | Same keys as `trait` | Second extra monster trait. |
| `level` | Integer from 0 to 13 in the editor | Number of Level stars. On Xyz cards it controls Rank. Link Monsters use the arrows instead. |
| `attack` | String such as `'1600'` or `'?'` | ATK text. A string preserves special display values. |
| `defense` | String such as `'1200'` or `'?'` | DEF text. On a Link Monster this is replaced by the LINK rating. |
| `pendulum` | Boolean | Enables a Pendulum frame for normal, effect, ritual, fusion, synchro, or Xyz. |
| `pendulumScale` | Integer from 0 to 13 in the editor | Scale in the Pendulum box. This renderer uses the same value on both sides. |
| `pendulumEffect` | String | Text in the Pendulum effect box. |
| `arrows` | Eight booleans | Link arrows in this order: ↖, ↑, ↗, ←, →, ↙, ↓, ↘. The number of enabled arrows becomes the LINK rating. |

Trait keys are `''` (none), `tc` (Normal), `ec` (Gemini), `tz` (Tuner), `tm` (Union), `kt` (Toon), `lh` (Spirit), `fz` (Flip), `ts` (Special Summon), and `xg` (Effect).

### Printing details and finishes

| Field | Values | Meaning |
| --- | --- | --- |
| `setCode` | String | Set or print code. Visible when `showSetCode` is enabled. |
| `password` | String | Card passcode. Keep leading zeros in the string. |
| `copyright` | String | Footer text. Use `''` for no footer text. |
| `showSetCode` | Boolean | Shows or hides the set code. |
| `showPassword` | Boolean | Shows or hides the passcode. |
| `hologram` | Boolean | Shows the stamp at the bottom right. |
| `nameColor` | CSS color or `''` | Title color. An empty string uses the frame's default. The interactive preview recognizes `#fbd705`, `#ffd700`, and `gold` for gold lettering. |
| `outlineColor` | CSS color or `''` | Title outline color. |
| `outlineWidth` | Number in original card pixels | Title outline thickness. The editor accepts 0 through 12. |
| `foilImage` | Image URL, data URL, or `''` | An optional overlay for the illustration. |
| `foilOpacity` | Number from 0 to 1 | Opacity of the illustration overlay. Zero disables it. |

### Original card type fields

The browser and Node `render()` functions also accept the original [ygo-card data format](DOC.md).

| Original field | Meaning | Current equivalent |
| --- | --- | --- |
| `type` | `monster`, `spell`, or `trap` | The category is inferred from `frame`. |
| `type2` | Monster frame, or spell/trap subtype. For example, `effect` / `xg`, `synchro` / `tt`, or `quick-play` / `sg`. | `frame` for monsters, `subtype` for spells and traps. |
| `type3` | First additional monster type, such as `tuner` / `tz`. Use `pendulum` / `lb` here to enable the Pendulum frame. | `trait` or `pendulum`. |
| `type4` | Second additional monster type. With a Pendulum card, this can carry a trait such as `tuner` / `tz`. | `extraTrait`. |

Short codes and the original lowercase English names are accepted. The `types` tuple can also supply the four fields in order. The original `desc`, `defend`, `_id`, `link`, and `lb_desc` fields are supported. For the Pendulum scale, both `lb_num` and the documented `lb_number` work.

```js
const card = {
  name: 'Star Messenger',
  type: 'monster',
  type2: 'effect',
  type3: 'pendulum',
  type4: 'tuner',
  lb_number: 4,
  lb_desc: 'A traveler watches over the stars.',
  desc: 'A traveler who carries messages between the stars.',
  race: 'spellcaster',
  attribute: 'light',
  level: 4,
  attack: 1600,
  defend: 1200,
}
```

[Component props and Node options](kinyo/docs/card-data.md) · [Browser and batch rendering](kinyo/README.md) · [简体中文](README_CN.md)
