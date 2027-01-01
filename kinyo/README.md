# Kinyo Template SDK

[项目首页](../README.md) · [组件参数和可选值](docs/card-data.md) · [开发指南](../CONTRIBUTING.md)

这个工作区包含通用模板编辑器和游戏王制卡模板。原仓库根目录仍可构建旧版 `ygo-card`。

## 运行

在 `kinyo/` 目录使用 Node.js 22。

```sh
npm ci
npm run dev
```

`npm run build:packages` 构建两个 SDK。`npm run build` 同时生成静态站点 `dist/`。运行 `npx playwright install chromium` 后，可用 `npm run verify` 验证类型、构建和浏览器回归。

## 模板接口

`@kinyo/template` 提供 `defineTemplate`、`templateEditor`、`mountTemplate`、`renderTemplate` 和 `exportTemplate`。一个模板定义作品数据的默认值、原始尺寸和版本，并实现两个 Kinyo 组件。

- `Form` 接收 `value` 和 `onChange`。它负责控件、条件显示和需要一起更新的字段。
- `Render` 接收同一个 `value` 和已经加载好的 `resources`。它负责卡面预览。

`prepare` 加载绘制依赖的资源。浏览器挂载和页面 PNG 导出共用模板的 `Render` 组件。Node 渲染使用原生 Canvas，复用同一棵游戏王卡面 TSX 组件树。游戏王的 3D 预览作为可选的 `Preview` 接入，共用同一份卡面像素。导出直接按目标尺寸重新绘制，默认生成 1626 × 2370 的 PNG。

`@kinyo/yugioh` 导出 `YugiohForm`、`YugiohCard` 和 `createYugiohTemplate`。使用方可传入素材目录或按路径解析素材。示例站点使用原仓库 `source/mold/` 中现有的字体、卡框和图标。卡图由用户上传。鼠标悬停在游戏王卡面上时，站点按需加载 Kinyo Three 来绘制透视倾斜，并用独立遮罩照亮烫金卡名和防伪标志。鼠标移开后恢复平面预览。启用减少动态效果或无法使用 WebGL 2 时，显示静态卡面。PNG 导出始终使用平面画笔。

```ts
import { exportTemplate } from '@kinyo/template'
import { createYugiohTemplate, fromLegacy } from '@kinyo/yugioh'

const yugioh = createYugiohTemplate()
const data = fromLegacy({
  name: '星野信使',
  type: 'monster',
  type2: 'effect',
  attribute: 'light',
  race: 'spellcaster',
  level: 4,
  attack: 1600,
  defend: 1200,
  desc: '在群星之间传递消息的旅人。',
})
const png = await exportTemplate(yugioh, data)
```

站点刷新后会重新初始化作品数据。卡图上传沿用旧画笔的图片缩放规则，目前没有独立裁剪界面。旧 SDK 的数据库、YDK 和卡组 PDF 入口仍在原包。

## 独立挂载

```ts
import { mount } from '@kinyo/yugioh'

const card = mount(canvas)
const values = { name: '星野信使' }
await card.render(values)
await card.render({ ...values, name: '新的卡名' })
card.unmount()
```

只绘制一次可用 `render(canvas, data)`。需要重复更新同一画布时用 `mount(canvas)`。连续更新时，以最后一次调用为准。被后续调用取代的更新返回 `false`。

浏览器默认从页面相对路径 `./yugioh-assets/` 加载卡框、字体和图标。可以通过 `{ assets: '/your-assets' }` 更换素材目录，或传入 `{ assets: { resolve: path => url } }` 自定义每个文件的 URL。

## Node.js

安装 `@kinyo/yugioh` 即可。Node 通过随依赖安装的 `@napi-rs/canvas` 绘制并返回 PNG `Buffer`。默认使用 npm 包附带的卡框和字体。需要自己的素材时，可以用 `assetRoot` 指定同结构的目录。使用本地卡图时，给 `render` 传入 `artworkPath`。

```js
import { writeFile } from 'node:fs/promises'
import { createYugiohRenderer } from '@kinyo/yugioh/node'

const renderer = await createYugiohRenderer()
try {
  const png = await renderer.render({ name: '星野信使' }, { scale: 2 })
  await writeFile('card.png', png)
} finally {
  await renderer.close()
}
```

单张卡可以直接使用 `render`。批量渲染请复用上面的 `renderer`。

```js
import { render } from '@kinyo/yugioh/node'

const png = await render({ name: '星野信使' }, { scale: 1 })
```

原有 `ygo-card` 和 `ygo-card-node` 入口继续提供向后兼容，采用新版组件 API 时使用 `@kinyo/yugioh`。

## 游戏王组件

[卡面](packages/yugioh/src/card.tsx)由 Kinyo UI TSX 组件组成。卡框、卡图、卡名、属性与星级、效果文字、攻防、链接箭头和印刷信息各自声明图层。[图层组件](packages/yugioh/src/card-layers.tsx)用 `CardBitmap` 和 `CardLabel` 描述图片与文字，字宽测量、特殊断行和旋转使用 Canvas 2D。重叠图层按同一顺序在一张 Canvas 上合成，浏览器挂载、3D 贴图、PNG 导出和 Node 使用这棵组件树。

[表单](packages/yugioh/src/form.tsx)分为基本信息、怪兽字段或魔法陷阱字段、外观和印刷信息。表单和卡面共享 `YugiohData`，旧字段在 SDK 入口转换。构建检查浏览器和 Node 入口的依赖，避免重新引入旧画笔。

## 像素回归

测试使用旧提交 `56313b1` 的画笔，在同一 Chromium 进程用同一份字体与图片生成旧版和新版。覆盖 16 组卡型、语言和长文本用例，在 1 倍和 2 倍尺寸比较 RGBA。Node 测试验证原生 Canvas 的输出尺寸、卡图和文字。不同 Canvas 后端的字体栅格化可能有细微差异。浏览器交互测试覆盖卡名实时更新、链接字段联动、上传卡图、PNG 下载、顶部链接与居中布局，以及悬停反光和离开后的画面恢复。
