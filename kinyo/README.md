# Kinyo Template

这个工作区包含通用模板编辑器、游戏王制卡模板和一套横版生日贺卡。原仓库根目录仍可构建旧版 `ygo-card`。

## 运行

在 `kinyo/` 目录使用 Node.js 22。

```sh
npm ci
npm run dev
npm run check
npm run build
npx playwright install chromium
npm test
```

`npm run build` 生成两个 npm 包的构建产物，并将站点构建到 `dist/`。

## 模板接口

`@kinyo/template` 提供 `defineTemplate`、`templateEditor`、`renderTemplate` 和 `exportTemplate`。一个模板定义作品数据的默认值、原始尺寸和版本，并实现两个 Kinyo 组件。

- `Form` 接收 `value` 和 `onChange`。它负责控件、条件显示和需要一起更新的字段。
- `Render` 接收同一个 `value` 和已经加载好的 `resources`。它负责卡面预览。

`prepare` 加载绘制依赖的资源。预览和导出都调用模板的 `paint`。游戏王先在原始分辨率绘制预览，Kinyo 再缩放到界面尺寸。导出直接按目标尺寸重新绘制，默认生成 1626 × 2370 的 PNG。

`@kinyo/yugioh` 导出 `YugiohForm`、`YugiohCard` 和 `createYugiohTemplate`。使用方可传入素材目录或按路径解析素材。示例站点使用原仓库 `source/mold/` 中现有的字体、卡框和图标。卡图由用户上传。鼠标悬停在游戏王卡面上时，站点按需加载 Kinyo Three 来绘制透视倾斜，并用独立遮罩照亮烫金卡名和防伪标志。鼠标移开后恢复平面预览。启用减少动态效果或无法使用 WebGL 2 时，显示静态卡面。PNG 导出始终使用平面画笔。

```ts
import { exportTemplate } from '@kinyo/template'
import { assetDirectory, createYugiohTemplate, fromLegacy } from '@kinyo/yugioh'

const yugioh = createYugiohTemplate(assetDirectory('/mold'))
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

站点切换模板时保留当前页面内的作品数据。刷新会重新初始化。卡图上传沿用旧画笔的图片缩放规则，目前没有独立裁剪界面。旧 SDK 的数据库、YDK 和卡组 PDF 入口仍在原包。

## 像素回归

测试使用旧提交 `56313b1` 的画笔，在同一 Chromium 进程用同一份字体与图片生成旧版和新版。覆盖 12 组卡型、语言和长文本用例，在 1 倍和 2 倍尺寸比较 RGBA。浏览器交互测试覆盖卡名实时更新、链接字段联动、上传卡图、PNG 下载、模板切换，以及悬停反光和离开后的画面恢复。
