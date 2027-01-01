# YugiohCard parameters

Use `YugiohCard` inside a Kinyo application. For a standalone canvas, `mountYugioh()` prepares resources and mounts the same component. The Node entry point accepts the same card data.

## Component props

| Prop | Type | Meaning |
| --- | --- | --- |
| `value` | `YugiohData` | The complete card data described below. Start with `defaultYugiohData()` and override the fields you need. |
| `resources` | `PreparedYugioh` | The loaded fonts, frame, icons, and artwork for this value. Get it from `await template.prepare(value)`. Prepare again after a change that selects different assets. |
| `width` | `number` | Display width in Kinyo logical pixels. |
| `height` | `number` | Display height in Kinyo logical pixels. The native aspect ratio is 813:1185. |
| `resolution` | `{ width: number; height: number }`, optional | Raster width and height before display scaling. Ordinary previews default to 813 × 1185. The standalone renderer sets this to the target output size. |

```tsx
import {
  assetDirectory, createYugiohTemplate, defaultYugiohData, YugiohCard,
} from '@kinyo/yugioh'

const template = createYugiohTemplate(assetDirectory('/mold'))
const value = { ...defaultYugiohData(), name: 'Star Messenger', language: 'en' } as const
const resources = await template.prepare(value)

app.render(<YugiohCard value={value} resources={resources} width={325} height={474} />)
```

For the browser example, serve the bundled `node_modules/@kinyo/yugioh/dist/mold/` directory at `/mold`, or use `createYugiohTemplate({ resolve: path => url })` to map the same relative asset paths to your host. `width` and `height` accept any positive display dimensions. Preserve the native aspect ratio to avoid stretching the preview.

## Card data

All fields below are part of `YugiohData`. Spread `defaultYugiohData()` so you only have to supply the fields you want to change.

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

## Node render options

The optional second argument to `render(value, options)` accepts:

| Option | Meaning |
| --- | --- |
| `scale` | Output multiplier relative to 813 × 1185. Defaults to `2`, giving 1626 × 2370. |
| `artworkPath` | Local PNG, JPEG, GIF, or WebP. Replaces `value.artwork` for that render. |
| `assetRoot` | Filesystem path to a custom mold directory. Omit it to use the assets bundled with the package. |
| `launchOptions` | Optional Playwright Chromium launch settings. |

See [SDK usage](../README.md) for keeping a renderer open across multiple cards.
