# SUWAŁKI · 苏瓦乌基

SUWAŁKI 是一款虚构现代军事 FPS 的第一阶段网页客户端。确认语言后播放品牌动画并初始化，再进入设置和基础训练。训练部署后进入黑屏场景，按 Esc 可打开暂停菜单。

## 本地运行

在仓库根目录运行静态服务器。

```sh
python3 -m http.server 4173 --bind 127.0.0.1
```

访问 [本地客户端](http://127.0.0.1:4173/)。使用 [开发模式](http://127.0.0.1:4173/?dev=1) 可跳过品牌动画、初始化、渲染器重建和教程加载。正式模式下，应用设置后的渲染器重建约需 30 秒。各阶段的时长在 [js/timing.js](js/timing.js) 中配置。

启动时默认选中 English，确认后才加载所选语言包。在设置中改选语言后，点击应用会重新加载该语言包。设置保存在当前页面内存中，刷新后按默认值重新启动。

## 添加语言

1. 复制 `js/locales/en/messages.json` 到 `js/locales/<语言代码>/messages.json`。
2. 翻译 JSON 的值，保留键名和 `{value}`、`{setting}` 等插值占位符。
3. 在 `js/i18n.js` 的 `languages` 中登记语言代码及该语言的自称。

## 静态部署

将仓库根目录作为 GitHub Pages 或 Vercel 的静态站点根目录发布，入口为 `index.html`。所有运行时路径均为相对路径。

阵营全称参照两组织的官方资料。[NATO](https://www.nato.int/en/what-is-nato.html) · [CSTO](https://en.odkb-csto.org/documents/documents/ustav_organizatsii_dogovora_o_kollektivnoy_bezopasnosti_/)
