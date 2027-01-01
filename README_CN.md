# @kinyo/yugioh

使用 Kinyo 在浏览器画布上绘制游戏王卡片，也可以在 Node.js 中导出 PNG。

## 安装

使用 Node.js 22。SDK 直接使用 Node Canvas 绘制。

```sh
npm install @kinyo/yugioh
```

## 准备素材

浏览器需要通过 URL 读取卡框、字体和图标。素材在安装后的 `node_modules/@kinyo/yugioh/dist/assets/`，把其内容交给现有网站的静态文件服务，保留子目录。默认从页面相对路径 `./yugioh-assets/` 读取；其他路径用 `{ assets: '/static/card-assets' }` 指定。Node.js 直接读取包里的素材。

## 渲染一张卡

可以直接复制[浏览器示例](README.md#browser)或 [Node.js 示例](README.md#nodejs)。两段代码都包含旧版「幽鬼兔」的完整 `data`。浏览器把 `data` 画到页面的 Canvas，Node.js 把 `data` 渲染为 PNG 并写入文件。

[卡片数据和可选值](README.md#card-data) · [组件属性](kinyo/docs/card-data.md) · [浏览器挂载和批量渲染](kinyo/README.md) · [English](README.md)
