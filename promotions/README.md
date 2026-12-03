# ClearWrite 推广资料

| 项目 | 源稿 | 维护入口 |
| --- | --- | --- |
| 微信图文 | [图文稿](wechat-illustrated/index.html) | 本地打开 HTML，原图保留在图文稿与共享素材目录。 |
| 本地模型封面 | [封面源稿](local-llm-cover/index.html) | `node promotions/local-llm-cover/render.cjs` |
| 小红书写作系列 | [第一版](xiaohongshu-writing/index.html)、[第二版](xiaohongshu-writing/index-v2.html) | `node promotions/xiaohongshu-writing/render.cjs` 或 `node promotions/xiaohongshu-writing/render-v2.cjs` |
| 小红书 Obsidian 系列 | [卡片源稿](xiaohongshu-obsidian/index.html) | `node promotions/xiaohongshu-obsidian/render.cjs` |

渲染命令从项目根目录执行，需要项目依赖及 Puppeteer 可用的 Chrome。现有小红书源稿使用远程字体和图标。各项目的 `output/` 用于可重建的本地导出。写作系列的 `reference-v2/` 保留已入库的八张参考图，供比对版本时使用。

`shared/` 存放跨项目共用的截图和裁图，学习闭环图链接到 [README 位图](../assets/readme/loop-zh.png)。两个小红书系列的 Overview 裁图分别保留。需要更换截图时，按各系列的 [写作素材记录](xiaohongshu-writing/assets/SOURCES.md) 与 [Obsidian 素材记录](xiaohongshu-obsidian/assets/SOURCES.md) 核对原图、裁切和文案。
