---
name: ClearWrite Full-Stack Design System
description: ClearWrite / IGT Web、移动端、CLI 三端统一的设计规范总纲
---

# ClearWrite 全端设计规范系统

更新日期：2026-12-07

本文是 ClearWrite / IGT 三端（桌面 Web、独立移动端、CLI 终端）设计规范的**总纲与索引**。它定义跨端共用的设计语言、各端专属规范、组件对照、可访问性基线与验收清单。

## 0. 文档治理与权威层级

三端共享品牌语言，但交付形态不同，规范由三份事实来源共同承载。冲突时按以下优先级裁决：

| 层级 | 文档 / 实现 | 权威范围 |
|---|---|---|
| L1 总纲 | 本文 `DESIGN-SYSTEM.md` | 跨端原则、色板映射、组件对照、验收清单 |
| L1 Web 细则 | 根目录 [DESIGN.md](DESIGN.md) | 桌面 Web 逐页、逐组件的现行规范 |
| L2 Web 实现 | `apps/web/src/visual-system.css` | Web 全部 CSS 变量的真实取值 |
| L2 移动实现 | `apps/mobile/src/styles.css` | 移动端 token、组件、暗色模式的真实取值 |
| L2 CLI 实现 | `lib/cli/ui/themes.mjs`、`lib/cli/ui/index.mjs` | 终端 ANSI 主题与渲染助手的真实行为 |

- **单点定义、多点对齐**：颜色语义在 L1 定义一次，三端各自实现。移动端色板通过 `scripts/smoke/mobile-app-smoke.mjs` 的 `assert.deepEqual(lightPalette, …)` 锁定，任一侧改色会触发失败。
- **改色即同步**：修改任一语义色，必须同时更新三端 L2 实现与相关冒烟断言，再更新本文映射表。
- **不覆盖历史**：本文记录当前有效规范，不记录迭代历史。历史报告、归档数据库与旧索引仅作背景，使用前须与现行实现核对。
- **不读 `docs/`**：`docs/` 为本地私有目录，本文与常规流程均不读取其中内容。

## 1. 设计原则（跨端共用）

ClearWrite 是面向长期英语学习的个人工作台。三端遵循同一组原则，按各自的交付形态表达。

1. **阅读优先**：学习正文、反馈、例句与释义具有足够字号和行高；不用数据后台的紧凑密度呈现长文。
2. **安静、清晰的层级**：浅色 Web 与移动端使用暖纸底、白色表面、深炭黑主动作和森林绿。排版、间距、字重、微纹理和轻阴影共同区分内容层级。CLI 使用终端自身背景，以语义色表达状态。
3. **一致而非机械统一**：同一功能的控件保持一致；阅读正文、紧凑图表与主要操作按用途采用不同规格。
4. **真实学习证据**：区分单次成功、练习得分、词汇自评与长期保留状态。不虚构指标，不把内部字段直接显示给学习者。
5. **本地优先**：保留 Markdown 可读记录与现有数据来源、路由及功能语义；界面调整不改变业务规则。
6. **证据边界**：一次正确回忆 ≠ 长期掌握；已保存反馈中的错误记录 ≠ 已确认的掌握状态或心理成因。
7. **可访问性内置**：对比度、焦点、键盘操作与触控目标是设计基线，不是事后补丁。

**端形态分工**：桌面 Web 承载深度阅读与高频操作的完整工作台；移动端是独立构建的 "Pocket Studio"，采用移动优先布局、导航与交互，不引入桌面组件；CLI 是终端客户端，专注快速输入—反馈与离线记录浏览。三端仅共享 Local Runtime 的 HTTP 契约与设计语言，不共享组件代码。

## 2. 跨端设计语言基座

### 2.1 色彩体系

#### 2.1.1 统一色板（语义 → 取值）

下表是三端共享的**颜色真值**。Web token 定义于 `visual-system.css`，移动端在 `styles.css` 中以别名重新声明相同色值，CLI 以 ANSI/truecolor 表达近似语义（见 §2.1.4）。

| 语义角色 | HEX | Web token | Mobile token | 用途 |
|---|---|---|---|---|
| 画布 | `#f8f7f3` | `--canvas` | `--canvas` | 暖纸页面背景，浅色模式叠加 `--canvas-grain` |
| 表面 | `#ffffff` | `--paper` | `--surface` | 卡片、面板、顶栏、弹窗 |
| 次要表面 | `#f5f5f4` | `--wash` | `--surface-2` | 悬停、辅助内容 |
| 深色正文 | `#292524` | `--ink` | `--ink` | 标题、正文 |
| 主动作 | `#18181b` | `--action` | `--primary` | 浅色模式主按钮，配白字 |
| 主动作 hover / active | `#27272a` / `#09090b` | `--action-hover` / `--action-active` | `--primary-hover` / `--primary-active` | 操作反馈 |
| 次要正文 | `#57534e` | `--ink-soft` | `--ink-2` | 浅灰底上的文字 |
| 辅助文字 | `#6b635c` | `--muted` | `--muted` | 时间戳、说明 |
| 边界 | `#e7e5e4` | `--line` / `--topbar-line` | `--line` / `--surface-3` | 卡片边界、分隔线 |
| 悬停边界 | `#d6d3d1` | `--line-hover` | — | 悬停态边界 |
| 控件边界 | `#8c857e` | `--control` | `--control` | 输入控件、需辨识的图形边界 |
| 品牌绿 | `#15803d` | `--accent` | `--brand` | 品牌标记、学习提示 |
| 品牌绿（悬停） | `#166534` | `--accent-hover` | — | 悬停时的深绿变体 |
| 品牌绿（文字） | `#166534` | `--accent-text` | `--accent` | 浅底上的绿色文字 |
| 品牌浅底 | `#f0fdf4` | `--accent-soft` | `--primary-soft` / `--accent-soft` | 选中态、学习提示 |
| 品牌描边 | `#d5ede0` | `--accent-border` | `--primary-line` | 浅绿区域描边 |
| 选中态文字 | `#15803d` | `--accent-active-text` | `--brand-ink` | 选中导航与胶囊文字 |
| 强调、选中边界及焦点 | `#15803d` | `--accent-outline` / `--selection-border` / `--focus-ring` | `--brand-line` | 选中图标、强调线、可见焦点 |

纸纹仅用于浅色页面画布。两层小尺寸静态 CSS 图案的单层不透明度上限为 1.5%。`forced-colors: active` 下关闭图案并使用系统 `Canvas`。普通文字在白色、暖纸与浅绿表面均须达到 4.5:1。

#### 2.1.2 语义色

| 语义 | 前景 | 实心 | 浅底 | Web token | Mobile token |
|---|---|---|---|---|---|
| 成功 | `#15803d` | `#15803d` | `#f0fdf4` | `--success-text` / `--success` / `--success-bg` | `--success` / fill / soft |
| 学习进展 | — | `#0284c7` | `#eff6ff` | `--learning` / `--learning-bg` | — |
| 提醒 | `#92400e` | `#f59e0b` | `#fffbeb` | `--warning-text` / `--warning` / `--warning-bg` | `--warning` / fill / soft |
| 危险 / 错误 | `#b91c1c` | `#ef4444` | `#fef2f2` | `--danger-text` / `--danger` / `--danger-bg` | `--danger` / fill / soft |
| 信息 | `#315b84` | — | `#edf4fc` | `--info` / `--info-bg` | — |

#### 2.1.3 数据色阶与学习状态色

- **数据色阶**（Web，`--data-*`）：每组四档依次为主色、深文字、浅内面、同色描边，后缀为 `-ink` / `-soft` / `-edge`。

| 色系 | 主色 | 深文字 | 浅内面 | 描边 |
|---|---|---|---|---|
| blue | `#2f6ac9` | `#1c4f9c` | `#eef4ff` | `#d5e4fb` |
| violet | `#7b4bc9` | `#6230a8` | `#f5effd` | `#e5d7f7` |
| amber | `#a5660d` | `#90500c` | `#fff5e7` | `#f5ddb7` |
| teal | `#128577` | `#0d6558` | `#e9f7f3` | `#c6e9df` |
| rose | `#c2436c` | `#a32b54` | `#fff0f4` | `#f7d5e0` |

- **词汇保留状态色**（Web，`--learning-status-*`；移动端复用同名变量）：New `#9b9f9c`、Learning `#87aad6`、Needs reinforcement `#d6a062`、Retained `#83ac8b`、Well retained `#3d805b`、Insufficient history `#c5c8c4`、Unavailable `#8d98a6`。不可用、零值与未知状态一律使用中性色，并保留明确文字或数值。

#### 2.1.4 CLI 终端色板

CLI 不改写终端自身背景/前景，仅使用语义化 ANSI 色。三套主题定义于 `lib/cli/ui/themes.mjs`，通过 `applyTheme()` 原地更新共享 `colors` 对象：

| 语义 | auto（默认，暖色浅底适配） | dark | light |
|---|---|---|---|
| gray | `rgb(74,77,88)` | bright ANSI 变体 | `black` |
| red（错误） | `rgb(176,49,54)` | `brightRed` | `red` |
| green（成功 / 订正） | `rgb(21,128,61)` | `brightGreen` | `green` |
| yellow（警告 / 标题） | `rgb(132,85,0)` | `brightYellow` | `yellow` |
| blue（Remember） | `rgb(65,91,184)` | `brightBlue` | `blue` |
| cyan（输入 / More natural） | `rgb(20,113,166)` | `brightCyan` | `cyan` |
| magenta（诊断 / 字段） | `rgb(112,77,176)` | `brightMagenta` | `magenta` |
| statusFg | `rgb(46,49,62)` | `brightWhite` | `black` |
| statusAccent | `rgb(137,215,238)` | `brightCyan` | `cyan` |
| statusMuted | `rgb(208,211,230)` | `white` | `black` |

CLI 分区函数色（`lib/cli/commands/render.mjs` 的 `SC`）：Evaluate=gray、Correction=green、More natural/refine=cyan、Why/diagnosis=magenta、Remember=blue。品牌与命令标题统一用 **bold+yellow**。

#### 2.1.5 色彩使用规则

- 卡片容器统一白面或透明继承白面，外边框用 `--line`。色彩集中在图标、数字、图表、进度条、徽标与卡内提示；**不给整卡铺彩色背景或彩色顶部边条**。
- 同一指标或序列保持可识别配色；数据分类色不承担成功 / 失败 / 掌握语义。
- 图表同时通过名称、数字、线型或点形区分，不仅依赖颜色。
- 对比度：普通文字 ≥ 4.5:1；非文字控件与图形 ≥ 3:1。浅灰底上优先用 `--ink-soft`，避免 `--muted` 低于阈值。
- 移动端 Hero 卡是唯一允许全品牌绿渐变的例外：`linear-gradient(135deg, #166534, #15803D)`，配白字与白底绿字按钮，确保对比度。

### 2.2 字体与排版

#### 2.2.1 字体栈

| 端 | 字体栈 | 备注 |
|---|---|---|
| Web | `"Plus Jakarta Sans", "DM Sans", system-ui, -apple-system, "Segoe UI", "Microsoft YaHei", sans-serif` | 通过 Google Fonts 加载；`font-synthesis: none` |
| Mobile | `-apple-system, BlinkMacSystemFont, "Roboto", "Noto Sans SC", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif` | 纯系统栈，不加载 Web 字体；输入框 ≥16px 防 iOS 缩放 |
| CLI | 终端默认等宽字体 | 不指定字体；用 truecolor 与字符宽度适配 |

#### 2.2.2 Web 字号角色（`visual-system.css` 语义变量）

| Token | rem / px | 使用场景 |
|---|---|---|
| `--text-chart` | .75 / 12 | 紧凑图表标记、少量徽标 |
| `--text-meta` | .8125 / 13 | 日期、元数据、次要数字 |
| `--text-secondary` | .875 / 14 | 辅助说明、次级标签 |
| `--text-control` | .9375 / 15 | 二级导航、按钮、主要表单标签 |
| `--text-ui` | 1 / 16 | 界面默认正文 |
| `--text-reading` | 1.0625 / 17 | 学习反馈、解释、报告、Markdown |
| `--text-example` | 1.125 / 18 | 英文例句、答案 |
| `--text-section` | 1.125 / 18 | 卡片及分区标题 |
| `--text-page-title` | 1.5 / 24 | 学习子页面标题 |

主标题 `h1` 为 `clamp(2.25rem, 3.3vw, 3.25rem)`（36–52px）；品牌字标、展示数字、焦点单词沿用各自层级。

#### 2.2.3 移动端字号阶梯（写实值）

`body` 15px / 1.55；字号阶梯：10 / 11 / 11.5 / 12 / 12.5 / 13 / 13.5 / 14 / 14.5 / 15 / 16 / 17 / 18 / 19 / 21 / 24 / 25 / 28 / 40px。

阅读优先规格：`.rich-text` 15px/1.68；`.result-text` 16px/1.6；`.field-textarea` 16px/1.6；`.bubble` 14.5px/1.6；练习题干 `.prompt` 21px/1.5/700；复习提示词 `.review-clue` 24px/1.35/740；`.big-number` 40px（≤340px 降 33px）。

#### 2.2.4 行高与字重

- 普通正文 1.65（Web）/ 1.55（Mobile）；阅读正文 1.7–1.85；答案约 1.7；标题与紧凑控件 1.2–1.5。
- 长文行宽 64–75ch；Practice log 反馈等记录页遵循全宽正文规范。不要用缩小字体适配溢出，优先换行、弹性宽度与栅格调整。
- 字重：Web 400–750（Jakarta Sans 提供 400/500/600/650/700/750）；Mobile 常见 600/620/650/680/700/720/740/760/780。

### 2.3 空间、形状与层级

| 维度 | Web | Mobile |
|---|---|---|
| 工作区最大宽 | `--workspace-max: 80rem` (1280px) | `≥600px` 底栏收窄为 `min(600px,100%)` |
| 页边距 | 2rem / 1.25rem / 1rem（桌面/平板/手机） | `--gutter: 16px`（≤340px 为 12px） |
| 面板内边距 | `--panel-padding: 1.75rem` | 卡片 `padding: 16px` |
| 卡片圆角 | `--radius: 20px` | `--radius-card: 22px` |
| 控件圆角 | `--radius-control: 12px` | `--radius-control: 14px` |
| 小组件圆角 | `--radius-sm: 8px` | 分项 10/14/16/18px，Sheet 顶部 28px |
| 常规交互目标 | `--target-size: 44px` | `.icon-button` 44×44，`.btn` 48px |
| 标准操作高度 | `--action-height: 48px`（核心 CTA 52px） | `.btn` 48px，`.field-wrap` 52px |
| 短标签主按钮最小宽 | `--action-min-width: 9rem` (144px) | — |

**阴影**：Web 用 `--shadow-sm` / `--shadow-surface`（卡片）、`--shadow-floating`（弹窗与悬浮）；移动端用 `--shadow-1` / `--shadow-card` / `--shadow-2`；暗色下阴影改为内高光 + 更深扩散。禁止用重阴影代替信息层级。

**边框**：以 1px 细线为主。`--line` / `--line-hover` 用于常规边界与悬停；`--focus-ring` 2px 轮廓、偏移 2px 用于焦点识别，不依赖 hover。

### 2.4 动效

| Token | 值 | 用途 |
|---|---|---|
| `--duration-fast` | 150ms | hover、边界、颜色反馈 |
| `--duration-normal` | 200ms | 弹窗、FAB、折叠展开 |
| `--ease-out` | `cubic-bezier(0.16, 1, 0.3, 1)` | 平滑收束 |
| Mobile `--ease` | `cubic-bezier(.2, .8, .25, 1)` | 底栏、Sheet、Toast |
| CLI Spinner | 80ms/帧 | Braille 帧序列 |

- 尊重 `prefers-reduced-motion`；高对比模式保留系统边界、选中与焦点信号。
- CLI 状态栏消息滚动 300ms/步；resize 150ms 防抖重绘。

### 2.5 可访问性基线（WCAG AA）

- 对比度：普通文字 ≥4.5:1，大字与图形 ≥3:1。
- 键盘：全功能可键盘操作；可见焦点环 2px、偏移 2px；逻辑 tab 顺序；弹窗有焦点管理与 Esc 关闭。
- 触控目标：常规 ≥44×44px；密集 Chip 36–40px；WCAG 2.2 SC 2.5.8 绝对下限 24×24px（移动冒烟强制校验）。
- 文本缩放：支持 200% 缩放，不横向溢出（局部可滚动容器除外）。输入控件 ≥16px 防 iOS 自动缩放。
- 语义化：原生 HTML 语义、ARIA 标签；视觉隐藏标签保留无障碍名称。图表不单靠颜色。
- 终端：可见宽度按 ANSI 剥离 + 全角/CJK 按 2 列计算；表格超宽时降级为竖排。

## 3. Web 端规范（桌面工作台）

> 完整逐页规范以 [DESIGN.md](DESIGN.md) §3–§8 为准；本节为结构索引。实现基础为 `apps/web/src/visual-system.css`。

### 3.1 全局导航

- 白底吸顶主栏，桌面高度 84px；品牌方块 42px、字标 24px、主导航文字 17px。
- Writing / Vocabulary / Practice / Ask 为线性图标 + 文字；My learning 靠右独立分组；设置齿轮 + 语言选择器位于分隔线右侧，齿轮是设置唯一入口。
- 选中态：浅绿底、深绿字、绿图标、细描边；切换路由不改变导航字号/尺寸/字重/位置。窄屏用可键盘操作菜单，图标与文字并存。

### 3.2 页面规范摘要

| 页面 | 关键规范 |
|---|---|
| My learning 子导航 | 24px 标题；Overview / Saved words / Saved notes / Handbook / Learning reports 自然宽度左排；通栏细线 + 2px 下划线选中，不用胶囊轨道；随页滚动不吸顶 |
| Overview | Saved material → Performance snapshot → 分析面板；桌面趋势/错误分布 7:5，词汇保留/观察优先级 4:8；使用共享森林绿和暖灰，趋势蓝 `#2289c9` 保留为本页数据色 |
| Handbook / Grammar check log | 40px 工具栏；每条记录独立白卡；Corrected 墨色 + 深绿标签；More natural 唯一浅绿强调 + 3px 左竖线；英文句 18px、默认行长 ≤64ch |
| Practice log | 顶部只保留返回与真实记录数；答案 18px/1.7、反馈 17px/1.85；Reference answer 唯一浅绿强调；Strengths / Improvements 两个独立等高区块 |
| Vocabulary / Practice / Ask / 报告 | 词与释义优先、IPA 按需显示；选择题完整选中态、作答前不泄露答案；问答与笔记阅读优先；报告正文 17px/1.75 |
| Writing | 保留较大写作输入与润色答案（19–22px），不为统一字号缩小 |
| Settings | 标签支持方向键与 Home/End；Markdown 文件设置用独立白面板 + 分隔线分区 |

### 3.3 组件与状态

- Primary 48px（核心 CTA 52px）、短标签最小宽 144px；Secondary 44–48px；Hint/Chip 36–40px；Icon button ≥44×44px；Input/Select 常规 48px。
- 状态齐全：default / hover / active / focus-visible / disabled / loading；错误信息靠近相关控件。
- FAB：扩展型 52px 胶囊、紧凑型 56×56 正圆；浮层可键盘操作、可关闭、可滚动。

## 4. 移动端规范（Pocket Studio）

### 4.1 定位与独立性

移动端是独立 Vite + React + TS 应用，产物输出到 `apps/web/dist/mobile/`、以 `/mobile/` 提供。**不导入 Web 组件或 CSS**，仅共享 Local Runtime HTTP 契约与色板取值（`styles.css` 文件头与 `core.tsx` 注释明确声明）。暗色模式为移动端独有；桌面 Web 为 light-only。

### 4.2 布局与导航

- 外壳 `.app` 为 `100dvh` flex 列；`.appbar` 顶栏最矮 54px（`padding` 含 `inset-top`）；`.screen` 独立纵向滚动。
- 底部 5 tab 导航：Today / Ask / **Write（中央 FAB）** / Words / Practice。`.nav-item` 最小高 52px、宽 ≥44px；FAB 44×38 上浮 10px。沉浸页（`/ask`、`/review`、词卡、`/chat`、`immersive=1`）加 `.app--no-nav` 隐藏底栏。
- Sheet 抽屉：`role="dialog" aria-modal="true"`，底部升起、圆角 28px、最高 88dvh，聚焦 + Esc / 点击遮罩关闭。
- 安全区：`viewport-fit=cover` + `env(safe-area-inset-*)`；原生 `__igtInsets()` 可覆盖 CSS 变量；键盘显隐写入 `data-igt-ime`，底栏下沉、dock 转静态。
- 下拉刷新：仅在滚动位置 ≤0 时起始，位移 ×0.45，封顶 76px，阈值 46px 触发 `igt:refresh`。

### 4.3 屏幕清单

hash 路由，`screenFor()` 12 个 case；当前实现为 **13 个 screen 组件、14 个测试路由变体**（`/home` `/write` `/words` `/words?tab=lookup` `/words?view=card` `/practice` `/ask` `/review` `/me` `/me/overview` `/me/handbook` `/me/coach` `/me/notes` `/settings`；`/chat` 未被当前 smoke 覆盖——AGENTS.md 中"12 screens"的说法已落后于实现）。

### 4.4 组件库（`apps/mobile/src/ui.tsx` + `styles.css`）

| 组件 | 规格 |
|---|---|
| `.btn` | 最小高 48px、padding 0 18px、圆角 14px、15px/680；变体 primary/secondary/ghost/danger/soft；`:active` scale(.975) |
| `.icon-button` | 44×44、圆角 14px；`:disabled` opacity .4 |
| `.chip` | 36px（按钮型 44px）、圆角 pill、13px/620；`.chip-row` 横向滚动 |
| `.field-wrap` / `.field-textarea` | 52px 输入（文字 16px）/ 116px 文本域；聚焦时品牌边 + 3px ring |
| `.card` | padding 16px、1px 边、圆角 22px、`--shadow-card`；变体 flush/action/hero/tint/accent |
| `.metric` / `.big-number` | 圆角 18px、数字 25px/760 / 40px/780 |
| `.list-row` / `.quick-tile` | 62px / 76px，图标 38×38 / 32×32 |
| `.badge` | 最小高 24px、11.5px/700、pill；primary/success/warning/danger/accent |
| `.grade` | 68px（≤340px 为 62px）；again/hard/good/easy 同权重 |
| `.bubble` | 最大宽 88%、圆角 18px、14.5px/1.6；user 右下 / ai 左下 |
| Icon | 45 个内联 SVG，24×24 viewBox、strokeWidth 1.8、默认 size 22 |

### 4.5 交互桥接

- `window.IgtBridge`（`@JavascriptInterface`）：haptic / speak / copy / share / sharedText / paste / locale / theme / setKeepScreenOn；JS 侧提供 Web 回退（振动、剪贴板、Web Share、TTS HTTP、`matchMedia`）。
- 返回：`__igtBack()` 出栈 navStack，返回 boolean 供 Android 决策；失败回首页。
- 分享：写出经 `native.share` → `ACTION_SEND`；接收经 `__igtShared(text)` 写入 `draft.write` 并跳 `/write`，冷/热启动均处理竞态。
- 草稿：`useDraft(key)` 写 `igt.mobile.draft.*`，供写作 / 问答 / 查词 / 练习复用；跨页追问链写 `draft.ask` 后自动发送。
- 模型偏好与桌面共用 `clearwrite.page-models`。

### 4.6 暗色模式

- 三层机制：`:root[data-theme="dark"]` 显式覆盖、`@media (prefers-color-scheme: dark) :root:not([data-theme])` 跟随系统、亮色为默认；`color-scheme` 同步切换。
- 暗色 token：`--canvas #1C1917`、`--surface #24201D`、`--surface-2 #2E2925`、`--ink #F8F7F3`、`--ink-2 #D6D3D1`、`--line #44403C`、`--primary #4ADE80`、`--brand #4ADE80`、`--brand-ink #86EFAC`。夜间画布使用纯色，语义色浅底改用深色（如 success soft `#12362A`）。暗色仅覆盖颜色与阴影，不覆盖间距/圆角/导航高度/动效。
- 状态：`igt.mobile.theme` ∈ `system | light | dark`，默认 `system`；`index.html` 内联脚本在 React 挂载前写入 `data-theme` 与主题色，避免白闪。原生在系统偏好模式下权威，用户显式选择优先。

### 4.7 触摸目标与阅读

常规目标 44px、密集 Chip 36–40px、绝对下限 24×24px（smoke 强制）；底栏目标 ≥44×44px。正文 15px/1.55，阅读正文 15px/1.68、结果 16px/1.6，题干与提示词放大以突出学习焦点。

## 5. CLI 端规范（终端呈现系统）

### 5.1 命令表面

公开命令 14 个（`/word` `/practice` `/text` `/ask` `/translate` `/chat` `/coach` `/handbook` `/stats` `/theme` `/model` `/voice` `/help` `/exit`），元数据单一真源为 `lib/cli/commands/registry.mjs`。**改动命令表面必须同时更新 `dispatch.mjs`、`help.mjs`、`registry.mjs`**。非 `/` 输入：中文占比 ≥30% 自动走翻译，其余走语法检查。

### 5.2 主题、色板与状态栏

- 主题 `auto | dark | light`（`tests/themes.test.mjs` 显式否定其它主题名）；`/theme` 写入 `IGT_THEME` 到 `.env`，`applyTheme()` 原地更新共享 `colors` 对象。**不要提前解构 `colors`**（如 `const { red } = colors`），否则主题切换后引用失效。
- 状态栏（`renderStatusBar`）固定在终端末两行，上方留 1 行 gap（滚动区 `\x1b[1;${rows-3}r`）。第 1 行 `IGT | Sessions: N | Errors: M` + 右对齐 `Model: <name>`；第 2 行服务器状态消息 + 作者，超宽时 300ms/步跑马灯。颜色刻意不加 `colors.reset`（透明底，跟随终端表面）。统计与模型来源为 `api.getStats()` 与本地 CLI 模型配置。
- **CLI model settings contract**：`igt.mjs` 在 Runtime 启动前与每次提示符处本地读取 CLI 模型配置渲染状态栏（架构测试登记的 grandfathered exception）；`/model` 的设置读写走 HTTP `GET/POST /settings/llm/cli`。响应不得包含 `apiKeys` / `config` / `saved` 或 `sk-`。

### 5.3 排版与分隔线

- 缩进基线 2 空格；反馈列表 `- ...`；chat 纠错外层 4 空格、note 6 空格。
- 分隔线 `─`：启动屏 / help / ask / chat 为 `min(66, max(20, cols()-3))`；语法检查 `min(60, max(20, cols()-3))`；`header()` 固定 48；Today 固定 44；Review Summary 固定 40。
- 宽度：`cols() = max(40, (columns||80)-1)`；help `min(76, max(40, cols()-4))`（≥70 列双栏，否则单栏）；practice `min(110, max(60, cols()-4))`。
- 表格：自实现 Markdown 表格，gray 边框，超宽降级为 `Header: value` 竖排；`/model` 用 `key.padEnd(12)` 伪表格。
- 折行：`wrapText()` 按词 + 列表/引用续行缩进 2；`wrapCJK()` 按可见列宽逐字符折行。

### 5.4 组件与交互元素

| 组件 | 规范 |
|---|---|
| `header(title, subtitle)` | 空行 + `  IGT`（bold+yellow）+ 标题 + gray 副标题 + 48 `─` |
| `box()` | `┌ ─ ┐ │ └ ┘ ├ ┤`，默认宽 60 / padding 2 / gray |
| `Spinner` | 10 帧 Braille，80ms/帧；文案如 Thinking / Translating / Saving |
| 图表 | `renderBarChart`（█/░）、`renderSparkline`（▂–█）、`renderLineChart`（█/▄ + 坐标轴）、`renderCompactStats`（●/○ + ✓/✗） |
| 输入循环 | raw mode + bracketed paste；`paste-filter.mjs` 折叠粘贴块内换行 |
| 提示符 | 统一后缀 `❯`；确认用 `[y/N]` / `[Y/n]`，选择用数字编号，评分 1–4 对应 again/hard/good/easy |

### 5.5 符号系统

`❯` 输入、`✓/✗` 正确/错误、`●/○` 进度、`─` 分隔、`┌┐└┘├┤│` 边框、`█░▂▃▄▅▆▇` 图表、`⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏` Spinner、`•` 项目符、`-` 反馈列表、`→` 关联/映射、`│` 引用、`·` 元信息分隔、`—` 破折/作者、`✎` chat 纠错、`🔊/🔇` 语音、`例` 帮助示例。

### 5.6 两套视觉语言与终端兼容

- **在线命令**：彩色 ANSI、2 空格缩进、`header()` 分隔线、`box()`、Spinner、`❯` 提示符；反馈分区按 SC 函数色。
- **离线浏览命令**（`igt-coach.mjs` / `igt-handbook.mjs`）：纯文本、**零 ANSI**、固定英文标签、`--- timestamp · entryId ---` 作记录分隔、`·` 作元信息分隔、显式分页提示（`Showing X–Y of Z.`）、必须附证据边界声明。无 Runtime、无 provider、无数据库（`/coach --type` 的解释路径存在已登记的 LLM 解析泄漏 TODO）。
- **兼容措施**：`visibleWidth()` 剥离 ANSI、CJK/emoji 按 2 列；win32 与非 win32 清屏序列区分；退出时恢复终端状态；控制字符净化 `/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g`。
- **现状缺口**（规范目标，尚未实现）：无 `NO_COLOR` / `FORCE_COLOR` / `supportsColor` 降级；输出侧不做 TTY 判断，ANSI 无条件输出；无 truecolor → 256 色回退；无 dumb terminal 分支。

## 6. 组件规范总表（跨端对照）

| 组件 | Web | Mobile | CLI | 关键一致点 |
|---|---|---|---|---|
| 主按钮 | `.primary` 48px、深色底白字 | `.btn--primary` 48px、ink 底 | — | 深色底、白字、圆角、focus 环 |
| 次按钮 | `.secondary` 白底细边 | `.btn--secondary` 白底细边 | — | 白底、细边、hover 变浅底 |
| 图标按钮 | ≥44×44 | `.icon-button` 44×44 | — | 线性图标、44px 目标 |
| Chip | 36–40px | `.chip` 36/44px | — | pill、筛选语义、完整选中态 |
| 输入 | 48px、`--control` 边 | `.field-wrap` 52px、文字 16px | `❯` 提示符 | 可辨识边界、可见焦点、清晰标签 |
| 卡片 | `--radius 20px`、白面细边 | `.card` 22px、白面细边 | `box()` 60 宽 | 白面、1px 边、轻阴影 |
| 选中态 | 浅绿底 + 深绿字 + 描边 | `--primary-soft` + `--brand-ink` | 数字编号 + 语义色 | 不只依赖文字颜色 |
| 抽屉 / 弹窗 | 浮层可关闭 + 焦点管理 | `.sheet` 底部升起 | — | `aria-modal`、Esc 关闭、长文本滚动 |
| 徽标 | 浅绿语义徽标 | `.badge` pill | — | 真实状态、不虚构指标 |
| 反馈分区 | 浅绿强调唯一化 | More natural 唯一浅绿 | SC 五分区色 | 强调单一化、其余弱化 |
| 状态栏 | — | — | 末两行固定 | 端专属组件 |

## 7. 响应式与断点

| 端 | 检查尺寸 |
|---|---|
| Web | 1440px、中等屏宽；窄屏 768 / 390 / 320px；200% 文字缩放 |
| Mobile | 320 / 360 / 390 / 430px；`≥600px` 底栏收窄；≤340px 字号与圆角降级 |
| CLI | 40 / 60 / 66 / 70 / 76 / 80 / 110 列边界，`cols()-1/-2/-3/-4` |

- 页面不得横向溢出（局部可滚动容器除外）；共享导航与组件变更必须检查受影响的兄弟页面。
- 不能只靠构建判断视觉正确性：确认标题、内容边界、选中状态、卡片等高与长文本换行。

## 8. 验收清单

| 端 | 命令 / 检查 |
|---|---|
| Web | `npm run web:typecheck`、`npm run client:build`（先清 `dist/` 再建 mobile，顺序不可颠倒）、`test:my-learning-web`、`test:handbook-web`、`test:practice-web`、词汇复习与收藏笔记浏览器检查 |
| Mobile | `npm run test:mobile-app`（静态路由 + 各屏 320–430px、触控目标、暗色、back/share/draft 桥接；合成数据）、`npm run mobile:typecheck`、`npm run mobile:build` |
| CLI | `npm run test:architecture`（边界 + CLI 模型契约 + `igt-add` HTTP 流）、`node --test tests/<file>.test.mjs`（themes / ask-render / handbook-cli / cli-models-route 等） |
| 跨端 | 色板映射一致性（移动 smoke 的 `assert.deepEqual`）、`npm run verify:practice-bank`（Practice 变更前后）、测试只用当前数据契约与合成记录，不修改真实学习数据 |

**关键顺序**：`npm run client:build` 会先清空 `apps/web/dist/` 再构建移动端；单独 `web:build` 会留下没有 `/mobile/` 产物的 dist。

## 9. 已知差距与统一路线（附录）

以下为当前实现与理想统一规范之间的差距，按端列出。本文如实记录现状，任何收敛动作需同步更新 L2 实现、本文与冒烟断言。

1. **色板靠"复制 + 测试锁死"**：移动端不共享 Web 变量，只复制色值并由 smoke 断言锁定；任一侧改色必须手动同步两侧。
2. **暗色仅移动端有**：Web `visual-system.css` 为 light-only，移动端暗色是对比度调校的外推值；如需全端暗色须新建 Web token 体系。
3. **尺寸 / 圆角双轨**：Web `--radius 20px / control 12px / target 44px`；移动 `--radius-card 22px / control 14px`、无 `--target-size` token（数值写在组件里）。这是交付形态差异，规范保留双轨，不强行统一。
4. **字体栈双轨**：Web 加载 Google Fonts，移动用纯系统栈；正文行高 1.65 vs 1.55，阅读字号 17px vs 15px。
5. **CLI 色板非 Web token 直接映射**：auto 主题是暖色浅底特调 truecolor；如需统一需明确是否复用本文 §2.1.1 的 HEX。
6. **CLI 终端无障碍缺口**：无 `NO_COLOR` / TTY 输出降级 / truecolor 回退 / dumb terminal 分支（§5.6）。
7. **屏幕计数过期**：AGENTS.md 与 Android README 的"12 screens"落后于实现（13 个组件 / 14 个路由变体，`/chat` 未覆盖）。
8. **原生壳层硬编码色**：`apps/android/MainActivity.java` 重复色值但不在 CSS token 体系内，仅被 smoke 间接约束。
9. **命令元数据三处同步**：改动命令表面必须同时更新 `dispatch.mjs` / `help.mjs` / `registry.mjs`（§5.1）。

---

**UI Designer**：像素君
**规范版本**：Full-Stack v1.0
**实现状态**：Web §3 与 DESIGN.md 一致；Mobile §4、CLI §5 依据现行实现整理；§9 差距为待收敛项。
