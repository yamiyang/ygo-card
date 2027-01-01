# @kinyo/yugioh

[English](README.md) · [SDK 文档](kinyo/README.md) · [开发指南](CONTRIBUTING.md)

使用 Kinyo 制作和渲染游戏王卡片。可以打开编辑器边改边看，也可以把卡片组件挂到自己的网页上，或从 Node.js 批量生成 PNG。

![游戏王制卡器，左侧显示卡面预览，右侧显示卡片表单](kinyo/docs/editor-preview.png)

## 快速开始

使用 Node.js 22，从仓库根目录运行：

```sh
npm ci --prefix kinyo
npm run dev --prefix kinyo
```

打开终端显示的地址。选好卡框后，表单会按卡型显示守备力、链接箭头或灵摆字段。预览支持上传卡图和鼠标倾斜，烫金卡名和防伪标志会随角度反光。导出的 PNG 默认是 1626 × 2370。

## 接入自己的项目

| 用途 | API |
| --- | --- |
| 在网页中独立挂载卡片 | `mountYugioh(canvas, assets)` |
| 在 Node.js 生成一张 PNG | `render(data, { assetRoot })` |
| 在 Node.js 批量制卡 | `createYugiohRenderer({ assetRoot })` |
| 在 Kinyo 应用中组合卡面和表单 | `YugiohCard` 和 `YugiohForm` |

新版由 `@kinyo/template` 提供模板协议、挂载和编辑器，由 `@kinyo/yugioh` 提供游戏王数据、表单和卡面组件。两包目前可从源码构建。浏览器和 Node.js 共享同一个 Kinyo 卡面组件。查看[完整示例、素材配置和发布目录](kinyo/README.md)。

## 验证改动

```sh
cd kinyo
npx playwright install chromium
npm run verify
```

验证流程包括 TypeScript、生产构建、浏览器交互、Node PNG 渲染和像素回归。固定环境下，使用旧版画笔对 12 组用例分别生成 1×、2× 基准图，并逐像素比较 RGBA。

原有 `ygo-card`、`ygo-card-node` 和 YDK、数据库、卡组 PDF 接口仍可使用。[旧版快速开始](LEGACY.md) · [旧版 API 文档](DOC.md)
