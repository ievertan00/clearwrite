# 移动端应用使用指南

<cite>
**本文引用的文件**   
- [apps/android/README.md](../apps/android/README.md)
- [apps/android/build.ps1](../apps/android/build.ps1)
- [apps/android/src/AndroidManifest.xml](../apps/android/src/AndroidManifest.xml)
- [apps/android/src/java/app/clearwrite/mobile/MainActivity.java](../apps/android/src/java/app/clearwrite/mobile/MainActivity.java)
- [apps/android/src/java/app/clearwrite/mobile/IgtBridge.java](../apps/android/src/java/app/clearwrite/mobile/IgtBridge.java)
- [apps/mobile/src/App.tsx](../apps/mobile/src/App.tsx)
- [apps/mobile/src/main.tsx](../apps/mobile/src/main.tsx)
- [apps/mobile/src/core.tsx](../apps/mobile/src/core.tsx)
- [apps/mobile/src/ui.tsx](../apps/mobile/src/ui.tsx)
- [apps/mobile/src/api.ts](../apps/mobile/src/api.ts)
- [apps/mobile/src/screens/Home.tsx](../apps/mobile/src/screens/Home.tsx)
- [apps/mobile/src/screens/Writing.tsx](../apps/mobile/src/screens/Writing.tsx)
- [apps/mobile/src/screens/Practice.tsx](../apps/mobile/src/screens/Practice.tsx)
- [apps/mobile/src/screens/Words.tsx](../apps/mobile/src/screens/Words.tsx)
- [apps/mobile/src/screens/Ask.tsx](../apps/mobile/src/screens/Ask.tsx)
- [apps/mobile/src/screens/Me.tsx](../apps/mobile/src/screens/Me.tsx)
- [apps/mobile/src/screens/Settings.tsx](../apps/mobile/src/screens/Settings.tsx)
- [apps/web/src/App.tsx](../apps/web/src/App.tsx)
- [apps/web/src/pages/Ask.tsx](../apps/web/src/pages/Ask.tsx)
- [apps/web/src/pages/Practice.tsx](../apps/web/src/pages/Practice.tsx)
- [apps/web/src/pages/VocabularyLibrary.tsx](../apps/web/src/pages/VocabularyLibrary.tsx)
</cite>

## 目录
1. [简介](#简介)
2. [安装与运行前提](#安装与运行前提)
3. [移动端总体架构](#移动端总体架构)
4. [主要页面与任务流程](#主要页面与任务流程)
5. [设置项说明](#设置项说明)
6. [移动端注意事项](#移动端注意事项)
7. [与 Web 端体验差异对比](#与-web-端体验差异对比)
8. [常见问题排查](#常见问题排查)
9. [结论](#结论)

## 简介
ClearWrite Android 移动应用为单手握持场景设计，界面不直接复用桌面网页组件库，而是独立实现导航、底部栏、下拉刷新、抽屉表单和全屏聚焦模式等体验。数据层仍通过 HTTP 接口访问同一台计算机上的 ClearWrite Local Runtime，因此学习记录、词汇表、语法检查日志和学习增长指标与桌面 Workspace 保持共享。

手机上的入口是原生 WebView Shell（`apps/android`），它加载远程构建产物 `http://127.0.0.1:5173/mobile/`。电脑必须运行 ClearWrite，并保持 USB 调试与 ADB 端口转发可用；当连接中断时，应用会显示带“重试”按钮的原生连接提示面板。

## 安装与运行前提
- Android 设备或模拟器：Android 8.0（API 26）及以上。
- 电脑环境：PowerShell 7、JDK 17、Android SDK Platform 36、Build Tools 36.0.0、Platform Tools，并将 `ANDROID_HOME` 指向 SDK 目录，确保 `adb` 在 PATH 中。
- ClearWrite 本地运行时已在电脑上启动并绑定到 `127.0.0.1`，记住其显示的端口号。
- 启用 Android 设备的 USB 调试，或在电脑上启动模拟器。

打包 APK 的命令流程包括安装依赖、构建 Android APK、构建前端客户端，再启动 Web 开发服务；正式安装后使用 `adb install -r` 将 `apps/android/build/ClearWrite-debug.apk` 安装到设备上。之后需要把安卓侧的固定端口 `5173` 反向转发到电脑的 ClearWrite 实际端口，例如：

```powershell
adb reverse tcp:5173 "tcp:$clearWritePort"
```

如果使用仅前端热更新的开发流程，可分别启动 Web 端开发服务器与移动端 Vite 服务器，并通过 `IGT_MOBILE_PORT` / `IGT_DEV_API_PORT` 调整端口。

### WebView 运行时依赖
| 条目 | 说明 |
|---|---|
| 运行时载体 | Android System WebView |
| 本机包名 | `app.clearwrite.mobile` |
| 最小系统版本 | Android 8.0（API 26） |
| 网络权限 | `android.permission.INTERNET` |
| WebView 来源 | 电脑运行的 ClearWrite Local Runtime |
| 固定前向端口 | 安卓侧使用 `127.0.0.1:5173` |

**Section sources**
- [apps/android/README.md:1-80](../apps/android/README.md#L1-L80)
- [apps/android/build.ps1:1-85](../apps/android/build.ps1#L1-L85)
- [apps/android/src/AndroidManifest.xml:1-33](../apps/android/src/AndroidManifest.xml#L1-L33)

## 移动端总体架构
下图展示从用户操作到后台服务的数据流，以及原生壳与前端界面之间的职责划分。

```mermaid
graph TB
    User["用户在手机上操作"] --> Shell["原生 Android 壳<br/>MainActivity"]
    Shell --> WebView["WebView 加载<br/>/mobile/ 构建产物"]
    WebView --> MobileUI["移动 React 界面<br/>Home / Writing / Words / Practice / Ask / Me"]
    WebView --> Bridge["IgtBridge JavaScript 桥<br/>剪贴板 / 朗读 / 震动 / 分享 / 系统参数"]
    MobileUI --> API["HTTP API 封装"]
    API --> LocalRuntime["电脑上的 Local Runtime"]
    LocalRuntime --> SQLite["SQLite 数据库与文件资源"]
```

**图示数据来源**
- [apps/android/src/java/app/clearwrite/mobile/MainActivity.java:18-60](../apps/android/src/java/app/clearwrite/mobile/MainActivity.java#L18-L60)
- [apps/android/src/java/app/clearwrite/mobile/IgtBridge.java:1-45](../apps/android/src/java/app/clearwrite/mobile/IgtBridge.java#L1-L45)
- [apps/mobile/src/core.tsx:23-40](../apps/mobile/src/core.tsx#L23-L40)
- [apps/mobile/src/api.ts:45-120](../apps/mobile/src/api.ts#L45-L120)

移动 UI 通过 `App.tsx` 进行路由选择，并由 `core.tsx` 提供状态、本地存储、浏览器/原生能力包装、路由栈和本地草稿存储；`api.ts` 统一调用 `/grammar`、`/translation`、`/ask`、`/word`、`/review`、`/practice/generate` 等接口。

```mermaid
classDiagram
    class MainActivity {
        +HOME : "http://127.0.0.1:5173/mobile/"
        +请求 WebView 加载页面()
        +显示连接面板()
        +注入安全区域与键盘高度()
        +处理来自其他应用的文本分享()
    }

    class IgtBridge {
        +haptic(kind)
        +speak(text)
        +copy(text)
        +share(text)
        +paste() string
        +sharedText() string
        +locale() string
        +theme() string
        +setKeepScreenOn(on)
    }

    class MobileApp {
        +根路由 App.tsx
        +核心 core.tsx
        +API api.ts
        +屏幕 Home/Writing/Words/Practice/Ask/Me
    }

    MainActivity --> MobileApp : "载入 WebView 内容"
    MobileApp --> IgtBridge : "通过 JS 桥调用原生能力"
    MobileApp --> LocalRuntime : "发起 HTTP 请求"
```

**图示数据来源**
- [apps/android/src/java/app/clearwrite/mobile/MainActivity.java:18-80](../apps/android/src/java/app/clearwrite/mobile/MainActivity.java#L18-L80)
- [apps/android/src/java/app/clearwrite/mobile/IgtBridge.java:1-143](../apps/android/src/java/app/clearwrite/mobile/IgtBridge.java#L1-L143)
- [apps/mobile/src/App.tsx:1-48](../apps/mobile/src/App.tsx#L1-L48)
- [apps/mobile/src/core.tsx:40-140](../apps/mobile/src/core.tsx#L40-L140)
- [apps/mobile/src/api.ts:120-251](../apps/mobile/src/api.ts#L120-L251)

## 主要页面与任务流程

### 总入口与功能跳转（Today / Home）
首页显示今日待复习单词数、近 7 天活动、最近学习事件及连接状态。快捷入口会跳转到：
- 写一句：进入 Writing 的 Refine；
- 查个词：进入 Words 的 Lookup；
- 练一句：进入 Practice；
- 问一句：进入 Ask。

若无法连接电脑端的 Local Runtime，首页会改用缓存中的最后学习状态，并显示“离线，显示上次保存的学习数据”。

```mermaid
flowchart TD
    Start(["打开应用"]) --> Home["Home 页面"]
    Home --> QuickWrite["快捷开始：写一句"]
    Home --> QuickWord["快捷开始：查个词"]
    Home --> QuickPractice["快捷开始：练一句"]
    Home --> QuickAsk["快捷开始：问一句"]
    QuickWrite --> WritingPage["Writing 页面"]
    QuickWord --> WordsPage["Words 页面"]
    QuickPractice --> PracticePage["Practice 页面"]
    QuickAsk --> AskPage["Ask 页面"]
```

**图示数据来源**
- [apps/mobile/src/screens/Home.tsx:1-148](../apps/mobile/src/screens/Home.tsx#L1-L148)
- [apps/mobile/src/App.tsx:65-110](../apps/mobile/src/App.tsx#L65-L110)

**Section sources**
- [apps/mobile/src/screens/Home.tsx:1-148](../apps/mobile/src/screens/Home.tsx#L1-L148)

### Writing：Refine 与 Express
Writing 页面支持两种模式：
- Refine：输入英文句子后检查语法、查看更自然表达、整体评价、记忆点与具体问题，并可保存到学习记录；
- Express：双向的中译英或英译中文本生成推荐翻译和语气说明。

典型用法：
1. 从 Home 点击“写一句”，或直接点击底部栏中间突出的 Writing 按钮。
2. 输入或粘贴一句话。
3. 点击“检查这一句”等待模型结果。
4. 如需收藏，点击“保存记录”，成功后结果会进入语法检查学习日志。
5. 可复制、朗读或使用“追问”直接跳到 Ask 页面。

Writing 的草稿保存在本机，避免 WebView 重载丢失内容。

```mermaid
sequenceDiagram
    participant User as "用户"
    participant Screen as "Writing 页面"
    participant API as "Local Runtime"
    participant Store as "本地草稿"

    User->>Screen: 输入句子
    Screen->>Store: 自动保存草稿
    User->>Screen: 点击“检查这一句”
    Screen->>API: POST /grammar
    API-->>Screen: 返回纠错与自然表达
    Screen->>User: 显示修正、更自然的说法、问题与建议
    User->>Screen: 点击“保存记录”
    Screen->>API: POST /grammar/save
    API-->>Screen: 确认保存结果
```

**图示数据来源**
- [apps/mobile/src/screens/Writing.tsx:1-201](../apps/mobile/src/screens/Writing.tsx#L1-L201)
- [apps/mobile/src/api.ts:150-251](../apps/mobile/src/api.ts#L150-L251)

**Section sources**
- [apps/mobile/src/screens/Writing.tsx:1-201](../apps/mobile/src/screens/Writing.tsx#L1-L201)

### Practice：练习
Practice 用于完成“看中文写英文”的句子练习。每次训练支持难度、语体和场景筛选，可逐步查看提示，提交后得到评分、参考译文和改进建议。

典型流程：
1. 点击“出一道题”。
2. 根据需要查看最多三段提示。
3. 写出自己的英文翻译并点击“检查”。
4. 查看得分、评语、参考译文和可改进的地方。
5. 点击“下一题”继续，或进入“学习概览”查看记录。

设置中的难度、语体、场景默认保存在当前会话上下文里，下次回到页面时会重新打开该配置面板以便调整。

```mermaid
flowchart TD
    Start(["点击“出一道题”"]) --> Load["服务端准备题目"]
    Load --> Display["显示题目与可选焦点"]
    Display --> Answer["写下你的英文"]
    Answer --> Hints{"是否需要提示"}
    Hints -->|是| Reveal["展开下一段提示"]
    Hints -->|否| Submit["点击“检查”"]
    Reveal --> Submit
    Submit --> Score["服务端评估"]
    Score --> Result["显示评分、参考译文与改进建议"]
    Result --> Next["下一题或查看记录"]
```

**图示数据来源**
- [apps/mobile/src/screens/Practice.tsx:1-180](../apps/mobile/src/screens/Practice.tsx#L1-L180)
- [apps/mobile/src/api.ts:198-251](../apps/mobile/src/api.ts#L198-L251)

**Section sources**
- [apps/mobile/src/screens/Practice.tsx:1-180](../apps/mobile/src/screens/Practice.tsx#L1-L180)

### Words：词汇与已收藏词条
Words 页面包含两个入口：
- Lookup：根据英文单词或中文释义查询词义、词性、音标注释、近义词、搭配、动词变化、例句、备注和记忆提示，并可将词条加入词库；
- Library / Review：浏览已收藏的词汇卡片，支持分页翻页和完整的四等级间隔重复复习流程。

收藏词条后可进入复习，复习卡片会显示待复习数量、单词释义与例句。词汇列表支持按词序、最近保存时间或下一次复习排序，也支持查看学习进度、复习状态分布和分页加载。

```mermaid
flowchart TD
    Entry(["进入 Words 页面"]) --> Choice{"Lookup 还是 Library"}
    Choice -->|Lookup| Search["搜索英文或中文"]
    Search --> Card["查看词条详情"]
    Card --> Save["加入词库"]
    Save --> List["进入词汇列表"]
    Choice -->|Library| View["浏览收藏词卡"]
    View --> Review["开始复习"]
    Review --> Rate["选择回忆评级"]
    Rate --> Schedule["更新间隔与复习计划"]
```

**图示数据来源**
- [apps/mobile/src/screens/Words.tsx:1-505](../apps/mobile/src/screens/Words.tsx#L1-L505)

**Section sources**
- [apps/mobile/src/screens/Words.tsx:1-505](../apps/mobile/src/screens/Words.tsx#L1-L505)

### Ask：用法问答与收藏笔记
Ask 页有两个标签：
- Chat：多轮用法问答，保留对话历史；
- Notes：查看已经保存为 Markdown 的问答笔记。

典型做法：
1. 在聊天框输入英语语法、词义或语气相关的问题。
2. 等待模型回答，必要时继续追问。
3. 点击“存为笔记”，系统将本轮或多轮问答保存为一条 Markdown 笔记。
4. 在 Notes 标签中打开笔记内容，也可删除已收藏的笔记。

如果从 Writing 页通过“追问”进入 Ask，会预填上一个纠正结果相关的提示语句。

```mermaid
sequenceDiagram
    participant User as "用户"
    participant Ask as "Ask 页面"
    participant API as "Local Runtime"
    participant FileStore as "机器上 Markdown 笔记"

    User->>Ask: 发送问题
    Ask->>API: POST /ask
    API-->>Ask: 返回答案、类别、标签与后续问题
    Ask->>User: 显示气泡式回答
    User->>Ask: 点击“存为笔记”
    Ask->>API: POST /ask/save
    API-->>FileStore: 保存 Markdown 文件
    FileStore-->>API: 返回文件信息
    API-->>Ask: 确认笔记已保存
```

**图示数据来源**
- [apps/mobile/src/screens/Ask.tsx:1-187](../apps/mobile/src/screens/Ask.tsx#L1-L187)
- [apps/mobile/src/api.ts:162-197](../apps/mobile/src/api.ts#L162-L197)

**Section sources**
- [apps/mobile/src/screens/Ask.tsx:1-187](../apps/mobile/src/screens/Ask.tsx#L1-L187)

### Me：我的学习汇总
Me 页面集中展示 30 天内记录数、词汇与语法统计、学习资料入口和最近活动。其子页面包括：
- Learning overview：趋势、优先问题、词汇回忆率、错误分类和活动事件；
- Grammar handbook：按类型回看语法检查记录；
- Coach：反复出现问题的解释和练习引导；
- Saved notes：收藏的 Ask Markdown 笔记。

My learning 与 Settings 顶部都可以通过右上角头像或设置按钮进入。

**Section sources**
- [apps/mobile/src/screens/Me.tsx:1-412](../apps/mobile/src/screens/Me.tsx#L1-L412)

### Settings：模型参数、运行环境与连接
Settings 负责移动端体验和后端运行信息。

重要选项：
- 界面语言：简体中文或 English；
- 主题：跟随系统、浅色、深色；
- 触觉反馈：移动端震动反馈开关；
- 屏幕常亮：防止在学习或朗读时屏幕熄灭；
- Model：与桌面端共用模型配置文件，可选择默认 profile，并为 grammar、translation、word-lookup、practice、coach、ask 等功能指定不同模型；
- Local Runtime：显示运行模式、数据库类型、资料格式、电脑上的文件路径；
- 连接诊断：测试 LLM 接口是否连通；
- 连接失败指引：如何重新启动 Local Runtime、连接 USB 调试、执行 adb reverse、重试。

```mermaid
flowchart TD
    Open["打开 Settings"] --> Profile["查看并选择默认模型配置"]
    Open --> PerPage["按功能页面指定模型"]
    Open --> Paths["查看机器上的文件路径"]
    Open --> Test["测试 LLM 连接"]
    Open --> Guide["查看连接失败处理步骤"]
```

**图示数据来源**
- [apps/mobile/src/screens/Settings.tsx:1-158](../apps/mobile/src/screens/Settings.tsx#L1-L158)

**Section sources**
- [apps/mobile/src/screens/Settings.tsx:1-158](../apps/mobile/src/screens/Settings.tsx#L1-L158)

## 设置项说明
| 设置项 | 作用 | 对用户的意义 |
|---|---|---|
| Language | 切换界面中英双语 | 适合中英文混用用户 |
| Theme | system / light / dark | 与系统深色模式一致或手动控制 |
| Haptics | 触发原生触觉反馈 | 打开后操作成功会有轻微震动 |
| Keep awake | 设置系统屏保标志 | 长时间阅读或练习时不易黑屏 |
| Default model profile | 所有功能的默认 LLM 配置 | 与桌面 Workspace 同步保存 |
| Model per feature | 为 Refine、Express、Look up、Practice、Coach、Ask 覆盖默认模型 | 不同任务使用更合适模型 |
| Runtime runtime | 当前 Runtime 运行方式 | 帮助用户确认是在本地开发环境 |
| Runtime database | 底层数据存储形式 | 通常为 SQLite |
| Runtime assets | 学习资料来源类型 | 通常为 markdown 文件资源 |
| File paths | 机器上 Markdown、Vault 等相关路径 | 帮助判断 Ask 笔记或 vault 目录是否正确 |
| Test connection | 对当前模型配置发起一次连接检测 | 先验证 LLM 接口，再区分是否是 app 连接问题 |

关于 Obsidian vault、Markdown 位置和 Selection lookup：
- Markdown 位置会通过设置页面的文件路径信息呈现。Ask 笔记最终保存的位置取决于 computer 上的 Local Runtime 配置。
- Vault 位置同样属于机器的文件系统配置，应在 Local Runtime 或项目配置中正确设置。
- Selection lookup 通常是桌面端选词能力；移动端通过独立 UI 提供 Lookup 查询和 Share to ClearWrite。若在手机上没有 Selection lookup 入口，属于体验差异，不是异常；可在 Home 使用“查个词”替代。

**Section sources**
- [apps/mobile/src/screens/Settings.tsx:1-158](../apps/mobile/src/screens/Settings.tsx#L1-L158)

## 移动端注意事项
### 屏幕尺寸与布局
- 导航栏固定在底部，Writing 使用突出中央的 FAB 按钮，适合单手操作。
- Words 卡片浏览、Review 全屏模式和部分沉浸页面会自动隐藏底部导航栏。
- 页面支持下拉刷新；输入框打开时系统会调整 WebView 高度，避免被软键盘遮挡。
- 安全区域（刘海、圆角、导航栏）由原生壳传递给前端 CSS 变量，保证内容不被切割。

### 粘贴长文本的性能预期
- Writing 会把粘贴文本追加到现有草稿中，并显示字符计数。长段落通常可行，但较长文本会增加网络请求与模型生成时间。
- Refine 和 Express 的网络超时较长（通常为几十秒到一分钟），复杂生成可能仍然需要十几秒；请避免同时做大量操作。
- 超长文档更适合先分段落检查。

### 与 Obsidian vault 的同步与磁盘写入
- Ask 笔记最终由 Local Runtime 以 Markdown 文件的形式保存在电脑目录中。手机版只提供 API 调用和列表展示。
- 如果出现“笔记未保存”或列表中看不到新笔记，请先检查电脑端文件路径是否与 Obsidian vault 目录一致，以及文件系统是否有写入权限。
- 修改或补充笔记时，建议在电脑端 vault 中确认，然后回到 App 中刷新笔记列表。

### 离线与本地缓存
- 首页、词汇列表、Notes 列表等模块都有 stale 状态提示：表示暂时无法连接后端，但仍展示最后缓存的内容。
- 本地数据主要包括：草稿、界面偏好、触觉反馈开关、默认模型和部分缓存响应。
- 离线时不可调用实时 LLM、不可保存新笔记、无法获取最新统计和词汇状态。

### 系统与权限
- 应用声明了 Internet 权限。
- TTS 能力在 Android 11+ 上使用 `<queries>` 声明，以绑定系统语音引擎。
- 剪切板读写在锁屏状态下可能失败，此时应解锁设备后再尝试粘贴或朗读。

**Section sources**
- [apps/android/README.md:15-80](../apps/android/README.md#L15-L80)
- [apps/android/src/AndroidManifest.xml:1-33](../apps/android/src/AndroidManifest.xml#L1-L33)
- [apps/mobile/src/core.tsx:65-140](../apps/mobile/src/core.tsx#L65-L140)
- [apps/mobile/src/screens/Home.tsx:25-50](../apps/mobile/src/screens/Home.tsx#L25-L50)
- [apps/mobile/src/screens/Ask.tsx:110-187](../apps/mobile/src/screens/Ask.tsx#L110-L187)

## 移动端任务流程图
以下是一个常见移动端任务集：快速检查一句话、收藏词条、完成几题练习、保存 Ask 笔记。

```mermaid
flowchart TD
    A["打开 ClearWrite"] --> B["Home 点击“写一句”"]
    B --> C["Writing：粘贴或输入一句话"]
    C --> D["点击“检查这一句”"]
    D --> E["查看修正和更自然表达"]
    E --> F["点击“保存记录”进入学习日志"]
    F --> G["回到主屏，点击“词汇”→“查个词”"]
    G --> H["输入单词并点击“加入词库”"]
    H --> I["切换到“句子练习”"]
    I --> J["出题 → 写答案 → 查看评分"]
    J --> K["继续下一题，然后查看学习概览"]
    K --> L["进入“问一句”"]
    L --> M["问一个用法问题并继续追问"]
    M --> N["点击“存为笔记”保存为 Markdown"]
```

## 与 Web 端体验差异对比
下表只比较普通用户的体验和使用感受，不涉及 Java/Kotlin 实现细节。

| 方面 | 移动 App 体验 | Web 端体验 |
|---|---|---|
| 导航结构 | 底部五段导航栏，Writing 使用居中突出按钮；沉浸式页面隐藏导航栏 | 左侧或顶部 Workspace 导航，分组菜单 |
| 交互方式 | 手指按压、长按粘贴、下拉刷新、底部抽屉设置 | 鼠标点击、滚轮滚动、悬浮按钮 |
| 写作方式 | 小屏幕输入框，常用 Action 排列在紧凑网格中 | 编辑区更宽，可配合更多侧边控制面板 |
| 词汇查看 | 单卡片翻页式浏览，支持四评级 SRS | 列表加详情弹窗，更多过滤条件和详情视图 |
| 练习界面 | 一题一屏，提示和提交按钮靠近输入法 | 一页多题，可批量调整和查看记录 |
| Ask 笔记 | 轻量的抽屉阅读，重点在小屏幕可读性 | 可调大小 Reader、笔记目录、复制和删除等完整工具条 |
| 系统能力 | 原生震动、系统朗读、Share to ClearWrite、Back 键 | 浏览器剪贴板、系统 TTS、标准浏览器行为 |
| 模型配置 | Settings 中列出 profiles，可为每项功能指定模型 | Workspace 内通过 settings 页面管理 LLM 配置 |
| 数据一致性 | 通过同一份 Local Runtime HTTP 接口读写 | 直接读取同一服务数据，学习记录保持一致 |

此外，Web 端还提供更丰富的工作区上下文，如独立的 Word review 页面、Handbook 和 Coach 详情页、Selection lookup 工具条等；移动端则由独立布局提供精简入口，核心 API 保持不变。

**Section sources**
- [apps/mobile/src/App.tsx:1-152](../apps/mobile/src/App.tsx#L1-L152)
- [apps/mobile/src/ui.tsx:1-120](../apps/mobile/src/ui.tsx#L1-L120)
- [apps/web/src/App.tsx:1-120](../apps/web/src/App.tsx#L1-L120)
- [apps/web/src/pages/Ask.tsx:1-120](../apps/web/src/pages/Ask.tsx#L1-L120)
- [apps/web/src/pages/Practice.tsx:1-120](../apps/web/src/pages/Practice.tsx#L1-L120)
- [apps/web/src/pages/VocabularyLibrary.tsx:1-80](../apps/web/src/pages/VocabularyLibrary.tsx#L1-L80)

## 常见问题排查

### 无法连接服务
症状：
- 打开 App 即显示连接面板；
- Home 页显示“连接：界面与数据来自电脑上的 Local Runtime”；
- 各页面报错显示“无法连接 Local Runtime”或 HTTP 错误。

排查步骤：
1. 确认电脑已启动 ClearWrite Local Runtime。
2. 确认电脑和手机位于同一调试环境中，手机已通过 USB 调试连接或模拟器正在运行。
3. 确认执行了端口转发命令，并把 ClearWrite Ready on 行显示的端口替换进去。
4. 如果设备断开后重连，重新执行 adb reverse，然后点击 App 中的 Retry。
5. 在 Settings 中选择正确的默认模型并点击“测试连接”，以区分 Network 层与 LLM 配置层的问题。

**Section sources**
- [apps/android/src/java/app/clearwrite/mobile/MainActivity.java:60-140](../apps/android/src/java/app/clearwrite/mobile/MainActivity.java#L60-L140)
- [apps/mobile/src/screens/Home.tsx:110-148](../apps/mobile/src/screens/Home.tsx#L110-L148)
- [apps/mobile/src/screens/Settings.tsx:100-158](../apps/mobile/src/screens/Settings.tsx#L100-L158)
- [apps/mobile/src/api.ts:120-160](../apps/mobile/src/api.ts#L120-L160)

### Vault 目录不存在或找不到笔记
症状：
- Ask 页面可以正常对话；
- 保存笔记失败，或 Saved notes 列表为空；
- Settings 中显示的文件路径与实际 Obsidian vault 不一致。

排查步骤：
1. 在 Settings 的“本机运行环境”区域查看机器上的文件路径。
2. 在电脑上确认 Local Runtime 所使用的 Markdown 目录确实存在且可写。
3. 确认 Obsidian vault 的路径与 Local Runtime 使用的笔记目录一致。
4. 如有必要，先在电脑端重新执行初始化或迁移脚本，使 vault 结构与 API 期望一致。
5. 回到 App 刷新 Ask 笔记列表。

**Section sources**
- [apps/mobile/src/screens/Settings.tsx:70-120](../apps/mobile/src/screens/Settings.tsx#L70-L120)
- [apps/mobile/src/screens/Ask.tsx:150-187](../apps/mobile/src/screens/Ask.tsx#L150-L187)

### 图片加载失败
症状：
- Ask 笔记中包含的图片无法显示；
- Notes 详情能读到文件名，但图像内容为空；
- 电脑本地 Markdown 文件本身没有图片或路径损坏。

排查步骤：
1. 在 Obsidian 或 Markdown 编辑器中检查相对或绝对图片链接是否能打开。
2. 确认图片物理文件存在于 vault 或其子目录中。
3. 如果 Obsidian 引用了外部 URL，检查该 URL 在当前网络下可访问。
4. 如果本地 Markdown 图片路径使用了主机名而不是相对路径，可能需要改为 Obsidian 认可的本地引用格式。
5. 修复后刷新 Notes 列表，重新打开对应笔记。

### 朗读无效或语音不可用
症状：
- 点击朗读后弹出“语音服务不可用”；
- 或播放无声音。

排查步骤：
1. 检查移动系统是否安装了 TTS 引擎。
2. 确认未在锁屏状态下频繁读取剪贴板或触发 TTS。
3. 如果 Native TTS 不可用，App 会尝试通过 `/tts/speak` 回退到 Local Runtime 音频播放。
4. 若网络也不通，则需恢复 Local Runtime 连接后再试。

**Section sources**
- [apps/android/src/java/app/clearwrite/mobile/IgtBridge.java:46-143](../apps/android/src/java/app/clearwrite/mobile/IgtBridge.java#L46-L143)
- [apps/mobile/src/core.tsx:88-140](../apps/mobile/src/core.tsx#L88-L140)

### 粘贴失败或剪贴板为空
症状：
- Writing 提示剪贴板为空；
- 从其他应用 Share to ClearWrite 后没有内容；
- 粘贴大段文字后卡顿。

排查步骤：
1. 解锁手机后再尝试粘贴。
2. 先复制一小段文字确认剪贴板有效。
3. Share to ClearWrite 只能传递纯文本；若从富文本应用分享，可能只获得一段文本。
4. 过长文本建议分段粘贴或先保存为 Markdown 后通过其他方式查看。

**Section sources**
- [apps/android/src/AndroidManifest.xml:16-33](../apps/android/src/AndroidManifest.xml#L16-L33)
- [apps/mobile/src/screens/Writing.tsx:70-105](../apps/mobile/src/screens/Writing.tsx#L70-L105)

## 结论
ClearWrite 移动应用的核心价值在于用适合手机的界面承载同一套 ClearWrite 学习数据。用户不必担心手机端与桌面端割裂：Grammar、Vocabulary、Practice、Ask 和 My learning 均指向本地 Local Runtime，而原始数据、笔记和 SQLite 仍停留在电脑中。

日常使用时最需要注意三点：
1. 始终确保 Local Runtime 正在运行且 adb reverse 正确转发 `5173`；
2. 把 Obsidian vault 与 Settings 中看到的文件路径对齐；
3. 长文本和大段笔记优先拆分操作，把网络等待和磁盘写入放在稳定环境下处理。

这样就能顺畅地在手机上完成快速纠错、收藏词条、练习和保存学习问答，并与桌面 Workspace 保持连贯的学习记录。