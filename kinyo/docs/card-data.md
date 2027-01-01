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

See [every `YugiohData` field and its supported values](../../README.md#card-data).

## Node render options

The optional second argument to `render(value, options)` accepts:

| Option | Meaning |
| --- | --- |
| `scale` | Output multiplier relative to 813 × 1185. Defaults to `2`, giving 1626 × 2370. |
| `artworkPath` | Local PNG, JPEG, GIF, or WebP. Replaces `value.artwork` for that render. |
| `assetRoot` | Filesystem path to a custom mold directory. Omit it to use the assets bundled with the package. |
| `launchOptions` | Optional Playwright Chromium launch settings. |

See [SDK usage](../README.md) for keeping a renderer open across multiple cards.
