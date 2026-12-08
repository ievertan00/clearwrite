# ClearWrite 推广资料

| 项目 | 源稿 | 维护入口 |
| --- | --- | --- |
| 微信图文 | [图文稿](wechat/illustrated/index.html) | 本地打开 HTML。 |
| 本地模型封面 | [封面源稿](covers/local-llm/index.html) | `node promotions/covers/local-llm/render.cjs` |
| 小红书写作系列 v1 | [卡片](xiaohongshu/writing/v1/index.html) · [文案](xiaohongshu/writing/v1/copy.md) | `node promotions/xiaohongshu/writing/v1/render.cjs` |
| 小红书写作系列 v2 | [卡片](xiaohongshu/writing/v2/index.html) · [文案](xiaohongshu/writing/v2/copy.md) | `node promotions/xiaohongshu/writing/v2/render.cjs` |
| 小红书 Obsidian 系列 | [卡片](xiaohongshu/obsidian/index.html) · [文案](xiaohongshu/obsidian/copy.md) | `node promotions/xiaohongshu/obsidian/render.cjs` |
| 六功能贴图方案 | [方案](feature-stickers/plan.md) | 按功能分组准备真实截图、示例数据与渲染入口。 |

渲染命令从项目根目录执行，需要项目依赖及 Puppeteer 可用的 Chrome。小红书源稿使用远程字体和图标。每个渲染入口把图片写入同级 `output/`，此目录由 Git 忽略。[写作 v2 参考图](xiaohongshu/writing/v2/reference)保留八张已入库的图，用于版本比对。已有导出的文件名保留上传顺序。

新建宣传项目时使用 `渠道/主题/`，有多个维护版本时在主题下使用 `v1/`、`v2/`。HTML 入口用 `index.html`，发布文案用 `copy.md`，项目专用图片放 `assets/`，素材记录用 `assets/sources.md`。文件名使用小写连字符，只有成套上传的图片按顺序编号。跨渠道使用的封面方案放 `covers/`。

[共享截图和裁图](shared/screenshots)以功能命名，裁图使用 `-crop` 后缀。学习闭环图沿用 [README 位图](../assets/readme/loop-zh.png)。两个小红书系列的 Overview 裁切尺寸不同，各自保留。重裁需要 `@napi-rs/canvas`，先查看各系列的素材记录与脚本入口。[写作素材记录](xiaohongshu/writing/assets/sources.md) · [Obsidian 素材记录](xiaohongshu/obsidian/assets/sources.md)
