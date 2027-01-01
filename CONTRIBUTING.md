# 开发指南

新版工程在 `kinyo/`，原仓库根目录保留旧 SDK 的构建和依赖。开发 Kinyo 版时使用 Node.js 22，安装工作区依赖即可。

```sh
cd kinyo
npm ci
npx playwright install chromium
npm run dev
```

Linux 缺少浏览器系统依赖时，使用 `npx playwright install --with-deps chromium`。

## 工程分工

| 目录 | 职责 |
| --- | --- |
| `kinyo/packages/template/` | 模板协议、通用编辑器、浏览器挂载和导出 |
| `kinyo/packages/yugioh/` | 游戏王的数据协议、表单、卡面组件和 Node 入口 |
| `kinyo/site/` | 制卡页面、素材路径绑定和 Kinyo Three 交互预览 |
| `source/mold/` | 原有卡框、图标和字体 |
| `kinyo/test/` | 编辑器交互、3D 预览、Node 渲染和像素回归 |
| `source/` 和根目录 `packages/` | 旧版 SDK 和原画笔 |

增加模板时，先定义作品数据、默认值和尺寸。模板提供 Kinyo `Form` 和 `Render` 组件。它们接收同一份数据，表单通过 `onChange` 更新它，画面通过 `prepare` 取得资源。模板专用的字段联动留在模板包里。带 3D 等交互的画面可以通过可选的 `Preview` 接入编辑器。详见 [SDK 文档](kinyo/README.md)。

## 检查和构建

在 `kinyo/` 运行：

| 命令 | 用途 |
| --- | --- |
| `npm run check` | TypeScript 检查 |
| `npm run build:packages` | 只构建浏览器和 Node SDK |
| `npm run build` | 构建 SDK 和静态站点 |
| `npm run preview` | 预览已构建的站点 |
| `npm test` | 构建 SDK 后运行 Playwright |
| `npm run verify` | 完整本地验证，与 GitHub Actions 一致 |

站点构建在 `kinyo/dist/`，可以部署到静态主机的子路径。npm 构建产物在各包的 `dist/`。可用 `npm pack --dry-run --workspaces` 检查发包内容。推送到 `master` 后，GitHub Actions 验证通过才会把站点部署到[在线制卡器](https://yamiyang.github.io/ygo-card/)。npm 包单独发布。

## 像素回归

`test/render.spec.js` 通过 Git 取出 `56313b1` 的旧画笔作为基准，需要该提交在本地历史中。每个用例用相同的字体和图片分别绘制旧版和新版，在 1× 和 2× 下逐像素比较 RGBA。

改动文字排版、字体加载或卡框坐标时，先运行：

```sh
npm run build:packages
npx playwright test test/render.spec.js
```

`test/node-render.spec.js` 还会检查 Node 原生 Canvas 的导出尺寸、卡图和卡名。浏览器回归与 Node 渲染使用各自的 Canvas 后端。CI 失败时可以从 Actions 下载 Playwright 产物，查看失败上下文和跟踪记录。
