---
name: ClearWrite Design System
description: ClearWrite 当前有效的界面设计与实现规范
---

# ClearWrite Design System

更新日期：2026-12-07

本文定义当前有效的设计规范，不记录逐次迭代历史。全局实现以 [visual-system.css](apps/web/src/visual-system.css) 为基础；页面例外在各自的 CSS 中声明。修改视觉规范时，同步修改对应实现与回归检查。

## 1. 产品与设计原则

ClearWrite 是面向长期英语学习的个人工作台，包含 Writing、Vocabulary、Practice、Ask 与 My learning。设计兼顾学习内容的深度阅读和高频操作效率。

- **阅读优先**：学习正文、反馈、例句与释义具有足够字号和行高，避免用数据后台的紧凑密度呈现长文。
- **安静、清晰的层级**：暖纸微纹理画布（`#F8F7F3`）、纯白内容表面、深炭黑主动作（`#18181B`）与克制的森林绿（`#15803D` / `#F0FDF4`）。以排版、间距和字重为主，利用低对比纸纹与多层轻阴影区分画布和内容表面。
- **一致而非机械统一**：同一功能的控件保持一致；阅读正文、紧凑图表与主要操作按用途采用不同规格。
- **真实学习证据**：区分单次成功、练习得分、词汇自评与长期保留状态。不虚构指标或把内部字段直接显示给学习者。
- **本地优先**：保留 Markdown 可读记录与现有数据来源、路由及功能语义。界面调整不改变业务规则。

桌面 Web 使用本规范的布局和组件体系。独立移动端（`apps/mobile`）共享基础色板及语义色，但保留 Pocket Studio 的移动优先布局、导航和交互，不引入桌面组件。

## 2. 颜色与设计 Token

### 2.1 基础色板

共享基础色值和 Web Token 对照见 [跨端设计规范 §2.1](DESIGN-SYSTEM.md#21-色彩体系)。Web 与移动端的 `--canvas` 使用暖纸底，`--canvas-grain` 在浅色工作区叠加两层固定尺寸的 CSS 微纹理，单层不透明度最高为 1.5%。内容与表单使用纯白表面，边框、分割线与次要文字使用 Stone 暖中性灰。桌面顶栏底边使用 [Web 样式](apps/web/src/visual-system.css) 中的 `--topbar-line`，字标的 Write 使用 `--accent-outline`。

### 2.2 语义与数据色

| 语义 | 前景 / 浅底 | 用途 |
|---|---|---|
| 成功 | `--success-text` / `--success-bg` | 成功状态、正向反馈 |
| 学习 | `--learning` / `--learning-bg` | 学习进展 |
| 提醒 | `--warning-text` / `--warning-bg` | 需关注的学习信息 |
| 危险 | `--danger-text` / `--danger-bg` | 错误、删除及失败状态 |
| 信息 | `--info` / `--info-bg` | 中性说明 |

森林绿 `#15803D` 同时用于品牌、交互高亮与成功前景，浅底为 `#F0FDF4`。该前景在白底、浅绿底及纯暖纸底上的对比度分别为 5.02:1、4.79:1、4.68:1，叠加纸纹后仍达到 4.5:1。

词汇保留状态统一使用 `--learning-status-*`，保持 New、Learning、Needs reinforcement、Retained、Well retained、Insufficient history 和 Unavailable 的现有语义与对应色。不可用、零值与未知状态使用中性色，并保留明确的文字或数值。

信息密集页面可使用 [跨端设计规范的共享数据色阶](DESIGN-SYSTEM.md#21-色彩体系)。使用时主色为 `--data-blue` 等变量，其余后缀为 `-ink`、`-soft`、`-edge`。

- 卡片容器统一白面或透明继承白面，外边框使用 `--line`。色彩集中在图标、数字、图表、进度条、徽标及卡内提示，不给整卡铺彩色背景或彩色顶部边条。
- 同一指标或序列保持可识别的配色，数据分类色不承担成功、失败、掌握等语义。
- 正文保持墨色；普通文字与背景对比度至少 4.5:1，必要的非文字控件及图形至少 3:1。浅灰底上优先使用 `--ink-soft`。
- 图表同时通过名称、数字、线型或点形区分，不仅依赖颜色。Overview 的局部配色见 §3.1。

### 2.3 尺寸、边界与空间

| Token | 值 | 用途 |
|---|---|---|
| `--workspace-max` | 80rem / 1280px | 工作区最大宽度 |
| `--page-gutter` | 2rem / 1.25rem / 1rem | 桌面 / 平板 / 手机水平页边距 |
| `--panel-padding` | 1.75rem | 标准面板桌面内边距 |
| `--radius` | 20px | 内容卡片与面板 |
| `--radius-control` | 12px | 控件与卡内区域 |
| `--radius-sm` | 8px | 小型标签与辅助组件 |
| `--target-size` | 44px | 常规交互目标最小尺寸 |
| `--action-height` | 48px | 标准主要操作高度 |
| `--action-min-width` | 9rem / 144px | 短标签主按钮最小宽度 |

卡片使用纯白表面和 1px 暖灰描边（`--line`），需要浮起层次时使用 `--shadow-surface`。`--shadow-sm` 与 `--shadow-surface` 均叠加 1px 近边阴影和低不透明度的暖调环境阴影。弹窗及悬浮按钮使用 `--shadow-floating`。组件复用现有间距与圆角，并以排版维持信息层级。

## 3. 导航与核心页面

### 全局导航

- 白底吸顶主栏，桌面高度 84px，品牌方块 42px、字标 24px、主导航文字 17px；响应式规格由全局样式管理。
- Writing / Express / Vocabulary / Practice / Ask / Chat 为左侧独立一级入口，使用相同的水平间距、线性图标和文字标签。Writing 沿用原语法检查入口，Express 沿用表达转换入口。My learning 仍位于右侧，紧邻设置齿轮与语言选择器左侧，齿轮为设置唯一入口。
- 中文引导下，七个一级入口依次为写作、表达、词汇、练习、提问、聊天、我的学习。提问使用问号气泡，与聊天的消息气泡区分。
- 一级选中态使用 `--accent-soft` 浅绿底、森林绿文字及图标、`--accent-border` 细描边；切换路由不改变主导航的字号、尺寸、字重或位置。
- 窄屏使用可键盘操作的菜单，图标与文字同时保留，不依赖图标单独表达目的地。

### My learning 子导航

- 共用标题区显示 `MY LEARNING` kicker 与当前子页面标题；内容区不重复页级标题。标题统一 24px，与各页共用左侧起线；标题组及 Overview 分组标题向内光学偏移 6px。
- Overview、Saved words、Saved notes、Handbook、Learning reports 五项自然宽度左排，15px 标签配 16px 图标。
- 二级页签直接置于暖纸底上，通栏分割线为 1px `--line`（#E7E5E4）。选中文字、图标及 2px 下划线使用 #15803D，文字在纸纹上至少达到 4.5:1。
- 子导航随页面滚动，不吸顶；窄屏可横向滚动且保留完整标签与选中项可见性。浮动控件不占用工作区宽度。

### 3.1 Overview

**结构**：Saved material（四张独立资料卡） → Performance snapshot（四项指标） → 分析面板。桌面分析区第一行趋势 / 错误分布为 7:5，第二行词汇保留 / 观察与优先级为 4:8；同一行卡片拉伸等高，窄屏改为自然高度的单列。不得通过空白说明行强行对齐。

| 区块 | 当前视觉与交互规范 |
|---|---|
| Saved material | 白卡；主要数字深绿配浅绿内面，增量徽标使用浅绿与深字；收藏词汇图标为森林绿配浅绿底，其余为暖灰。标题区保留 View recent activity 与 Open practice log。 |
| Performance snapshot | 白底四格、细线分隔，深绿数字和进度条，环比使用独立语义色。 |
| How performance changes | 当前时段天蓝色实线、实心点与淡面积；上一时段灰色虚线、空心点。图例在绘图区右上方，使用纯线段标记；点击热区透明。 |
| Error distribution | 按数量降序；Grammar 深绿、Vocabulary 蓝、Mechanics 琥珀、Style 柔绿、Clarity 灰；最高分类的 Focus area 使用浅绿提示及左侧强调线。零值保持中性。 |
| Word retention | 保留词汇状态色、名称和计数，堆叠条及单列图例整体垂直居中。 |
| A brief observation / Top priorities | 白面观察卡，正文墨色；最多三项真实优先级，显示 N / 3，编号依次为琥珀、橙、深绿。无数据不补虚假条目。 |

Overview 的数字、进度及交互高亮沿用森林绿 `#15803D` 和浅绿 `#F0FDF4`。`pages/LearningDashboard.css` 中的 `--overview-*` 变量保留趋势蓝 `#2289c9`、错误分布与优先级等数据专色。

趋势时段控件为四等分按钮，窄屏改为 2×2，日期输入与按钮可折行。时段调整仅影响趋势面板自身的数据请求，不重算其他面板。Saved material 大数字表示全量库存，Word retention 表示当前库存状态。

仅展示有助于理解和操作的计数、时段、状态与必要反馈；低频记录通过抽屉查看，不恢复整块 Recent activity 或冗余口径说明。必要的数据来源异常、无日期提示与空态必须保留。

### 3.2 Handbook / Grammar check log

- 40px 紧凑工具栏包含真实搜索、筛选、Search 和 Clear；窄屏折行，视觉隐藏的标签仍保留无障碍名称。
- 每条记录为独立白卡，细边、低干扰。Original 弱化，Corrected 使用墨色正文和深绿标签；More natural 是唯一浅绿强调区域，使用 #F0FDF4 底、细描边及 #15803D 的标题与左侧 3px 竖线。
- 英文句子采用 18px，说明正文采用阅读字号；默认行长不超过 64ch。Saved explanations and notes 可折叠，仅最近条目默认展开，支持一键展开 / 收起全部。
- 桌面主栏与 19rem 右栏组成双列；右栏三张概览卡及分布、快捷筛选使用真实记录数据，≤1080px 改为单列。标题对齐，卡片自然排布，避免填充无意义内容。

### 3.3 Practice log

`#dashboard?view=practice-log` 使用共用子页面标题；内容顶部只保留返回 Overview 与真实记录数。

每条练习为独立白卡：日期、练习类型与中性评分 → 可折行元数据 → Prompt → 上下排列的 Your answer / Corrected answer → Reference answer → Feedback → Strengths / Improvements → 必要的 Evidence。

- 不展示内部 Question ID、重复 Mode 或原始评测键名。标题使用 Sentence case，遵循界面语言词典。
- Reference answer 是唯一浅绿强调区域，使用 #F0FDF4 底与 #15803D 细描边和标题。Corrected answer 使用深绿标题及适度字重。
- 答案 18px / 1.7；反馈与笔记 17px / 1.85。反馈占满卡片内容宽度，桌面两端对齐、窄屏自然左对齐；保留段落、列表及重点强调。
- Strengths 和 Improvements 为两个独立等高区块，≤720px 改为单列。元数据与长文本安全换行，不裁切正文。
- 保留加载、错误、空态以及原始 Markdown 回退；未识别的内容不丢失。缺少真实反馈时显示 Not recorded，而非推测。

数据约束：

| 界面字段 | 来源 |
|---|---|
| Corrected answer | `corrected_answer`，针对学习者答案的订正 |
| Reference answer | 题库参考译文，与订正答案严格区分 |
| Feedback | `feedback_zh` |
| Strengths | `strengths_zh` |
| Improvements | `improvements_zh` |

历史 Markdown 为 append-only；`getEnrichedOverviewPracticeLog()` 从 `practice_attempts.feedback` 关联补齐缺失评测内容，仅影响响应，不覆写原文件。已有日志字段优先，结构化记录保留完整反馈区，纯自由文本不强行套用字段。接口仅提供 `{count, markdown}`，不得凭空新增筛选、收藏、平均分、分类或侧栏聚合指标。

### 3.4 Vocabulary、Practice、Ask 与报告

- **词汇查询与复习**：单词、释义、答案及例句优先；Word status 和 Review history 位于词汇详情末尾。历史默认折叠。回忆题面不常显 IPA，仅当音标存在时提供 Show the IPA；提示按钮与揭晓音标共用稳定的 44px 槽位，答案揭晓后正常显示词性与音标。
- **Practice**：宽屏设置页左侧依次为练习重点和会话设置，右侧默认展开三步练习指南。窄屏将指南放在会话设置下方，默认折叠并支持键盘展开。题目、答案输入、反馈与纠正按自然顺序呈现。选择卡片有完整选中状态，不只依赖文字颜色；避免在作答前泄露参考答案。
- **Ask / Saved notes**：问题、回答、收藏笔记以阅读体验为先。笔记详情使用独立可关闭弹窗；标题、标签与摘要保持层级清晰，正文允许长文本换行。
- **Learning reports**：报告正文采用 17px 阅读字号及 1.75 行高；历史列表、模型与生成控件保持紧凑。生成、失败、空态明确反馈。
- **Writing**：保留现有较大的写作输入及润色答案（核心文字通常 19–22px），无需为了统一字号而缩小。Correction 中被修改的词使用明显可辨的浅绿高亮：`color-mix(in srgb, var(--accent) 20%, var(--paper))` 底色，正文保持墨色，不用近乎白色的 `--success-bg`。
- **Writing · Why 列表**：按顺序编号，展示修改对照及其理由，润色条目带有可选提示。错误分类与严重度保存在 Markdown 复习记录中。模型在 `explanation` 中输出的内联 `Original` / `Correction` / `Explanation` 字段名只在展示层解析，不改写已保存的反馈；未识别的文本原样显示。Web 说明沿用 Evaluate 和 Remember 的正文字号（默认 19px，窄屏 16px），行高为 1.7，正文和条目分隔线使用同一列宽。独立移动端使用 16px、1.65 行高。两端保留正文中的换行，续行与正文左边缘对齐，长字符串可以折行。Web 窄屏的修改对照纵向排列。

### 3.5 Settings 与文件设置

模型与 Markdown 设置共享标题位置、工作区和左对齐起线。设置标签支持键盘方向键、Home / End；选中态为浅绿底配深绿图标及文字。

Markdown 文件设置使用独立白色面板，以分隔线区分文件夹、文件与操作。每项依次为标签、说明、可编辑等宽路径及浏览操作；桌面浏览按钮位于输入框右侧，窄屏折行。底部保存、重置和真实结果状态按语义呈现。装饰插图可在窄屏隐藏。

## 4. 按钮与表单

| 组件 | 尺寸 | 视觉 |
|---|---|---|
| Primary | 48px，核心 CTA 可 52px；短标签最小宽 144px | 深炭黑 `--action`（#18181B）配白字，承载当前任务的主操作 |
| Secondary | 44–48px，按内容自适应宽度 | 白底、细边、中深色文字 |
| Hint / Chip | 36–40px 视觉高度 | 选中或高亮用 #F0FDF4 浅底与 #15803D 文字及边界。未选中用白底或暖灰描边 |
| Icon button | 常规目标 ≥44×44px | 线性图标，透明或浅底 |
| Input / Select | 常规 48px，紧凑筛选按场景 | 可辨识边界、清晰标签、可见焦点 |

常规按钮使用 15px 字号，长标签自然增加宽度，窄屏可折行或满宽。圆形按钮不继承主按钮最小宽度；紧凑筛选不照搬大 CTA。

- Hover：按钮使用轻微背景、文字或边界变化，不造成布局位移；主按钮可使用 `--action-hover`。
- Active：使用 `--action-active` 或克制的按压反馈。
- Focus-visible：`--focus-ring` 2px 轮廓，偏移 2px；焦点识别不依赖 hover。
- Disabled / Loading：使用禁用颜色、明确状态与真实操作结果；错误信息靠近相关控件。

## 5. FAB 与浮层

- 扩展型 FAB 高 52px、胶囊圆角，深色主动作或白底描边状态，使用 `--shadow-floating`。
- 紧凑型 FAB 通常 56×56px，保持正圆；桌面、窄屏及安全区域均不遮挡核心操作。
- 所有浮层可键盘操作，弹窗支持关闭、焦点管理和长文本滚动；浮动按钮覆盖布局而不预留侧栏。

## 6. 选择卡片与复习评分

- 未选中使用白底与暖灰细边。多选卡与专题胶囊选中时，使用 #F0FDF4 浅底、#15803D 边界及勾选标记。支持选中状态的评分控件沿用同一色组。保持控件尺寸和位置稳定。
- Review 的 Again / Hard / Good / Easy 具有相同视觉权重和尺寸，避免诱导评分。
- 信息提示与得分采用真实状态，不能将一次正确回忆等同于长期掌握。

## 7. Typography 与阅读节奏

字体栈：Plus Jakarta Sans、DM Sans、system-ui、-apple-system、sans-serif。中英混排使用系统字体回退，避免过度字距。

下表是 Web 的标准字号角色，集中定义在全局 CSS；使用语义变量而非新增任意像素值。

| Token | rem / px | 使用场景 |
|---|---|---|
| `--text-chart` | .75rem / 12px | 紧凑图表标记及少量徽标 |
| `--text-meta` | .8125rem / 13px | 日期、元数据、次要数字 |
| `--text-secondary` | .875rem / 14px | 辅助说明、次级标签 |
| `--text-control` | .9375rem / 15px | 二级导航、按钮、主要表单标签 |
| `--text-ui` | 1rem / 16px | 界面默认正文 |
| `--text-reading` | 1.0625rem / 17px | 学习反馈、解释、报告及 Markdown |
| `--text-example` | 1.125rem / 18px | 英文例句、答案 |
| `--text-section` | 1.125rem / 18px | 卡片及分区标题 |
| `--text-page-title` | 1.5rem / 24px | 学习子页面标题 |

- 普通正文行高 1.65；阅读正文 1.7–1.85；答案约 1.7；标题与紧凑控件约 1.2–1.5。
- 标准主标题可根据页面在 2.25–3.25rem 范围内流式变化；品牌字标、展示数字和焦点单词沿用各自的尺寸层级。
- 长文一般使用 64–75ch 的合理行宽，Practice log 反馈等特定记录页遵循全宽正文规范。不要通过缩小字体适配文本溢出；优先换行、弹性宽度与栅格调整。
- 移除说明文字后不保留空白占位。标准正文、反馈、元数据和交互标签不混用同一字号。

## 8. 动效、响应式与验收

| Token | 值 | 用途 |
|---|---|---|
| `--duration-fast` | 150ms | hover、边界与颜色反馈 |
| `--duration-normal` | 200ms | 弹窗、FAB、折叠展开 |
| `--ease-out` | cubic-bezier(0.16, 1, 0.3, 1) | 平滑收束 |

- 尊重 `prefers-reduced-motion`。纸纹使用小尺寸的静态 CSS 渐变，避免资源请求、动画与滤镜。`forced-colors: active` 下回退到系统 `Canvas` 纯色，保留系统边界、选中与焦点信号。检查纸纹最深处的普通文字对比度，并确认滚动与文本渲染正常。
- 桌面检查 1440px 与中等屏宽；窄屏检查 768、390、320px，另检查 200% 文字缩放。页面不得横向溢出，局部可滚动容器除外。
- 共享导航与组件变更必须检查受影响的兄弟页面。确认标题、内容边界、选中状态、卡片等高及长文本换行，不能只通过构建判断视觉正确性。
- Web 端使用 `npm run web:typecheck`、`npm run client:build` 及相关冒烟测试。尤其关注 `test:my-learning-web`、`test:handbook-web`、`test:practice-web` 和词汇复习、收藏笔记的浏览器检查；独立移动端使用 `test:mobile-app`。
- 浏览器断言覆盖纸色与高对比纯色回退、暖灰分割线、森林绿选中态及阅读强调区、深炭黑主按钮和移动端暗色映射。
- 测试使用当前已有数据契约和合成测试记录，不修改真实学习数据。更新过时的视觉断言时必须保留其原本验证的可读性、布局与行为目标。
