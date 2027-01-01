# @kinyo/yugioh

用 Kinyo 在 Node.js 中把游戏王卡片渲染成 PNG。

## 安装

使用 Node.js 22。

```sh
npm install @kinyo/yugioh playwright
npx playwright install chromium
```

## 渲染一张卡

保存为 `card.mjs`，执行 `node card.mjs`。

```js
import { writeFile } from 'node:fs/promises'
import { defaultYugiohData, render } from '@kinyo/yugioh/node'

const png = await render({
  ...defaultYugiohData(),
  name: '星野信使',
  description: '在群星之间传递消息的旅人。',
})

await writeFile('card.png', png)
```

`render()` 返回 PNG `Buffer`，默认尺寸为 1626 × 2370，卡框和字体已随包提供。要加载本地卡图，可传入第二个参数 `{ artworkPath: './artwork.png' }`。

[卡片数据和可选值](README.md#card-data) · [组件属性](kinyo/docs/card-data.md) · [浏览器挂载和批量渲染](kinyo/README.md) · [English](README.md)
