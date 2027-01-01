# @kinyo/yugioh

使用 Kinyo 在浏览器画布上绘制游戏王卡片，也可以在 Node.js 中导出 PNG。

## 安装

使用 Node.js 22。SDK 直接使用 Node Canvas 绘制。

```sh
npm install @kinyo/yugioh
```

## 渲染一张卡

保存为 `card.mjs`，执行 `node card.mjs`。

```js
import { writeFile } from 'node:fs/promises'
import { render } from '@kinyo/yugioh/node'

const png = await render({
  name: '星野信使',
  description: '在群星之间传递消息的旅人。',
})

await writeFile('card.png', png)
```

`render()` 返回 PNG `Buffer`，默认尺寸为 1626 × 2370，卡框和字体已随包提供。要加载本地卡图，可传入第二个参数 `{ artworkPath: './artwork.png' }`。

[完整卡片数据](README.md#define-one-card) · [浏览器示例](README.md#browser) · [卡片数据和可选值](README.md#card-data) · [组件属性](kinyo/docs/card-data.md) · [浏览器挂载和批量渲染](kinyo/README.md) · [English](README.md)
