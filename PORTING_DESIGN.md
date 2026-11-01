# KC3改 (KC3Kai) 移植为 poi 插件架构与全功能落地设计方案

## 1. 项目概述

KC3改 (KC3Kai) 是《舰队Collection》领域历史最悠久、功能最全面的 Chrome 浏览器扩展之一。其标志性功能包括：
1. **战略室 (Strategy Room)**：拥有近 50 个功能标签页，提供详尽的舰娘/装备图鉴、改修日历、出击海图记录、大建开发统计、活动锁船规划、资源战果曲线图表等。
2. **多主题 DevTools 监控面板**：夏色 (Natsuiro)、紫 (Murasaki)、月光 (Moonlight)、极简 (Plain)、默认 (Default) 等。
3. **战斗预测与大破预警**：实时精确计算战斗结果、MVP 与大破进击拦截（妖精遮罩）。
4. **游戏内字幕与任务联动**：实时监听语音并显示双语台词字幕，任务自动翻译与树状图跟踪。

本项目旨在将 KC3改 **全功能无损移植** 为 poi 桌面客户端的插件（`poi-plugin-kc3`），让提督在享受 poi 优异的客户端框架和网络代理能力的同时，完整拥有 KC3改原汁原味的主题面板、战斗预报、大破拦截及战略室。

---

## 2. 移植可行性与架构策略

### 2.1 为什么采用“容器化 + 兼容垫片层（Shim/Adapter）”而非推倒重写？

- **推倒重写的致命缺陷**：
  KC3Kai 源码包含数十万行纯原生 JavaScript (ES6) + jQuery + Dexie.js + Bootstrap 代码。若强行推倒重写为 React / Redux，不仅需要数千小时的巨大工作量，而且极难还原其复杂的动效、声音、各主题排版细节，甚至可能在战斗预测算法上引入细微误差，更无法同步上游后续的数据维护。
- **兼容垫片层的巨大优势**：
  poi 运行在 Electron (Chromium) 内部，与 Chrome Extension 拥有 **100% 相同的前端运行时环境**（DOM, Canvas, Web Audio, IndexedDB, CSS3, ESNext 均原生一致）。只需编写一个轻量级的 `Chrome API Polyfill` 并在网络层做格式适配，即可让 KC3Kai 原版代码 **直接运行**！

### 2.2 整体架构拓扑图

```
┌────────────────────────────────────────────────────────────────────────┐
│                        poi 宿主 (Electron 运行时)                       │
├───────────────────────────────────┬────────────────────────────────────┤
│           游戏区域 (<webview>)     │          poi 插件区域 / 浮窗       │
│  ┌─────────────────────────────┐  │  ┌──────────────────────────────┐  │
│  │ DMM 游戏画面 (Canvas)       │  │  │ poi 标签栏 / MainPanel.es    │  │
│  │ ─────────────────────────── │  │  │  - 面板主题切换器            │  │
│  │ Injections 注入层:           │  │  │  - 独立战略室启动器          │  │
│  │  - 妖精大破进击拦截遮罩     │  │  │  - 独立面板悬浮窗开关        │  │
│  │  - 实时台词双语字幕浮层     │  │  │  - 插件运行状态与设置        │  │
│  │  - 任务翻译悬浮提示         │  │  └──────────────┬───────────────┘  │
│  └──────────────▲──────────────┘  │                 │                  │
│                 │ (executeScript) │                 ▼                  │
│  ┌──────────────┴──────────────┐  │  ┌──────────────────────────────┐  │
│  │     KC3 Injections 适配器    │  │  │  DevTools 面板宿主 (iframe)   │  │
│  └──────────────▲──────────────┘  │  │  - Natsuiro / Murasaki 等    │  │
│                 │                 │  └──────────────┬───────────────┘  │
├─────────────────┼─────────────────┴─────────────────┼──────────────────┤
│                 │      KC3 兼容垫片与数据桥接层      │                  │
│                 │                                   │                  │
│  ┌──────────────┴───────────────────────────────────┴───────────────┐  │
│  │ 1. Chrome API Polyfill (chrome.runtime, storage, tabs, etc.)     │  │
│  │ 2. HAR 网络数据适配器 (poi game.response -> KC3Request)           │  │
│  │ 3. 音频监听器 (session.webRequest -> Voice Subtitle Trigger)     │  │
│  │ 4. 数据库持久化层 (原生 IndexedDB / Dexie.js)                     │  │
│  └──────────────────────────────────▲───────────────────────────────┘  │
│                                     │                                  │
│                 ┌───────────────────┴──────────────────┐               │
│                 │ poi 网络核心 (game.response / 代理)   │               │
│                 └──────────────────────────────────────┘               │
└────────────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────────────┐
│                 独立 Electron 窗口: 完整战略室 (Strategy Room)          │
│   (pages/strategy/strategy.html - 40+ 标签页, 图鉴, 资源曲线, 海图记录) │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 3. 核心技术模块实现细节

### 3.1 Chrome API 垫片层 (`chrome-shim.js`)
提供以下浏览器扩展专有 API 的垫片实现：
1. **`chrome.runtime`**：
   - `sendMessage(msg, cb)`：通过内存中的全局消息中心（EventEmitter）在 devtools 面板、后台服务、注入脚本之间传递消息。
   - `onMessage.addListener(fn)`：注册消息监听器。
   - `getURL(path)`：将相对路径解析为文件系统的绝对路径或本地 file:// 协议路径。
2. **`chrome.storage`**：
   - 映射至浏览器的 `localStorage` 或 Electron 的本地配置存储，提供异步的 `get` / `set` 接口。
3. **`chrome.notifications`**：
   - 映射到 HTML5 Notification API 以及 Electron 的 `Notification` 模块，原生支持远征归还、入渠修复、疲劳恢复的桌面气泡通知。
4. **`chrome.devtools`**：
   - 提供 `chrome.devtools.network.onRequestFinished` 模拟事件分发器；
   - 提供 `chrome.devtools.inspectedWindow` 虚拟对象。

### 3.2 网络适配器 (`PoiNetworkAdapter.js`)
KC3 原生依赖 HAR (HTTP Archive) 格式的数据结构：
- 请求：`har.request.url`, `har.request.method`, `har.request.postData.text`
- 响应：`har.response.status`, `har.response.content.text`

poi 提供了：
- `window.addEventListener('game.response', (e) => ...)`：包含 `{ method, path, body, postBody }`。

适配器将 poi 的事件转换为标准 HAR 格式后，直接调用 `KC3Network.received(fakeHar)`。由此，KC3 改的 `Kcsapi.js` 与 `BattlePrediction.js` 完全不需要改动即可自动处理港区刷新、编队更新、出击走点、昼战、夜战、结算战果！

### 3.3 音频与字幕监听器 (`VoiceSubtitleAdapter.js`)
KC3 改的实时字幕依赖对 `/kcs2/resources/voice/...` 静态音频文件的加载感知。
在 Electron 层面，通过 `remote.session.defaultSession.webRequest.onCompleted` 监听该路径下的 mp3 资源，并在命中时解析舰娘 ID 和语音编号，通过消息中心触发字幕渲染。

### 3.4 游戏内注入交互 (`GameOverlayInjector.js`)
在 poi 的游戏容器内（`<webview>`）注入：
1. **大破进击红屏妖精拦截遮罩**：当战斗预测检测到大破时，向游戏 webview 注入阻断层，防止手滑点错出击。
2. **双语台词字幕浮层**：在游戏画面底部悬浮展示舰娘即时台词文本与翻译。

### 3.5 战略室 (Strategy Room)
- 在 poi 插件面板上提供一个醒目的「打开 KC3 战略室」按钮及快捷入口。
- 点击后通过 Electron `BrowserWindow` 弹出一个独立的现代化大窗口，加载 `kc3/pages/strategy/strategy.html`。
- 战略室享有完整的窗口分辨率，不受 poi 侧边栏宽度限制，40 多个子功能尽情施展。

---

## 4. 目录结构规划

```
kc3改poi插件/
├── PORTING_DESIGN.md         # 架构设计与移植说明文档（本文档）
├── package.json              # poi 插件配置
├── index.es                  # poi 插件生命周期入口与导出
├── assets/                   # 插件本身的 UI 图标与资源
├── src/
│   ├── adapter/
│   │   ├── chrome-shim.js    # Chrome 扩展 API 兼容垫片层
│   │   ├── har-adapter.js    # poi game.response -> HAR 格式转换器
│   │   ├── voice-monitor.js  # 音频请求监听与字幕触发器
│   │   └── webview-bridge.js # 游戏内 webview 注入桥梁
│   ├── services/
│   │   ├── background-service.js # 模拟 KC3 background page 的守护逻辑
│   │   └── window-manager.js     # 战略室与浮动面板窗口管理器
│   └── views/
│       ├── MainPanel.es      # poi 内部展示的主 React 界面
│       ├── PanelContainer.es # 面板 iframe 宿主与尺寸自适应容器
│       └── SettingsTab.es    # 插件配置与功能开关
└── kc3/                      # KC3Kai 精简后的完整运行时
    ├── assets/               # 样式表、字体、图标、台词数据库
    ├── data/                 # 游戏数据源、立绘信息
    ├── library/              # KC3 核心逻辑库 (Kcsapi, BattlePrediction, Database 等)
    └── pages/                # DevTools 面板与战略室 (strategy.html)
```

---

## 5. 开发步骤与落地里程碑

- [x] **Milestone 1**: 考察评估与总体架构设计文档编写。
- [x] **Milestone 2**: 解压 `KC3Kai-master.zip`，剔除 Flash 原始源文件（.fla, .xcf）与冗余开发包，构建干净的 `kc3/` 运行时目录。
- [x] **Milestone 3**: 编写 `chrome-shim.js`，实现 `chrome.*` 全套基础垫片。
- [x] **Milestone 4**: 编写网络 HAR 适配器与数据分发层，对接 poi `game.response`。
- [x] **Milestone 5**: 构建 poi 插件骨架（`package.json`, `index.es`, `MainPanel.es`），在 poi 标签页中成功加载夏色面板。
- [x] **Milestone 6**: 实现独立窗口管理器，支持一键呼出全功能战略室。
- [x] **Milestone 7**: 实现语音监听与游戏画面注入（台词字幕 + 大破进击拦截）。
- [x] **Milestone 8**: 综合联调与打包验证。

---

## 6. 核心排查与关键适配经验记录

### 6.1 路径含特殊符号与中文导致的白屏（Percent-Encoding）
在 macOS 上，工程路径通常包含空格、特殊符号与中文字符（例如本地磁盘包含空格或 `&`）。若直接拼接 `file://${path}` 赋值给 `iframe.src` 或 `BrowserWindow.loadURL`，Chromium 的 URL 解析器会将 `&` 视作参数分隔符或因中文未编码导致导航请求直接被丢弃（表现为永久 `about:blank` 白屏）。
**解决方案**：全量使用 Node.js 原生的 `url.pathToFileURL(filePath).href` 进行标准文件 URL 转换。

### 6.2 Electron Node.js Module 劫持导致 jQuery / Dexie 无法挂载全局
在 Electron 渲染进程中若存在 `window.module` / `window.exports`，前端库（`jquery.min.js`, `dexie.min.js`, `bottleneck.min.js`, `FileSaver.min.js`）会误认为当前运行在 CommonJS 模块环境中，只向 `module.exports` 赋值而不向 `window.$` / `window.Dexie` 挂载全局变量，导致后续脚本直接抛出 `ReferenceError: $ is not defined` 并中断执行。
**解决方案**：
1. 独立窗口中严格配置 `webPreferences: { nodeIntegration: false }`；
2. 在 `global.js` 头部主动接管并暂时脱钩 `window.module`；
3. 在 `jquery.min.js` 和 `dexie.min.js` 末尾显式追加安全兜底：强制映射 `window.$ = window.jQuery` 与 `window.Dexie`。

### 6.3 默认隐藏样式与面板自动激活
1. `strategy.html` 原始源码在 `body` 标签写有 `class="xhidden"`（`display: none;`），已在 HTML 中彻底移除；
2. KC3 监控面板主题默认在等待母港数据时将主布局 `.wrapper` 设为 `display: none;`，已在面板初始化中调用 `Activate()`，确保插件一打开即完整呈现经典壁纸、提督卡片、4编队槽位与计时器。

### 6.4 丢失 Git Submodule 语言包导致 DOM Ready 白屏
- **现象**：从 GitHub 打包的 zip 缺失 `kc3-translations` 子模块，导致 DOM 阶段同步读取 `data/lang/data/en/ships.json` 触发 404，`$.ajax` 返回 `undefined`，进而引发 `JSON.parse("undefined")` 异常阻断渲染。
- **解决方案**：
  1. 完整克隆并填充 `kc3-translations` 仓库至 `kc3/data/lang/`；
  2. 在 `jquery-utils.js` 中注入本地文件直读拦截器（`fs.readFileSync`），并在文件不存在时返回 `{ status: 404, responseText: '{}' }`，确保永不因 JSON 解析崩溃。

### 6.5 Web Worker 绝对路径适配
- **现象**：战略室资源曲线与资材标签页在启动 Worker 时报 `Failed to load dexie.min.js`。
- **解决方案**：修正 `chrome.runtime.getURL("")` 为当前本地插件目录绝对路径，使 Web Worker 能正确解析 `file:///` 协议下的依赖脚本。

### 6.6 跨帧/跨进程通信隔离与穿透机制（BroadcastChannel 与 postMessage）
- **现象**：在 Electron 中，外部 POI 宿主窗口与 `iframe` 面板具有不同文件路径或处于 opaque/null origin，`BroadcastChannel` 严格基于同源策略导致数据无法跨帧传递；且 `har` 对象含有函数时 `postMessage` 触发 `DataCloneError`。
- **解决方案**：
  1. 剥离 HAR 中的不可序列化方法，接收端通过原型包装还原 `getContent(callback)`；
  2. 使用 W3C 标准的 `window.postMessage(packet, '*')` 与 `window.addEventListener('message')` 建立无视同源隔离的双向穿透通信通道；
  3. 当 KC3 监控面板调用 `KC3Network.listen()` 注册就绪后，主动向父窗口发送 `KC3_PANEL_READY` 信号，触发握手即时同步。

### 6.7 POI Redux Store 状态逆向合成（支持先启动游戏后启动插件）
- **现象**：用户在打开 KC3 插件前游戏已在母港运行，网络 API 数据包已过去，插件界面常驻显示「正在等待游戏响应……」。
- **解决方案**：
  1. 在 `har-adapter.es` 中实现 `syncCurrentPoiGameState()`，直接从 POI 的 `window.getStore('const')` 和 `window.getStore('info')` 中提取 Master 图鉴、8 项资材、舰娘列表、4 支舰队编成与装备库，动态逆向合成 `api_start2`、`api_get_member/require_info` 与 `api_port/port` 的标准 KCSAPI HAR 包派发入 KC3 管线；
  2. 在控制栏提供「🔄 同步数据」按钮供随时手动刷新。

### 6.8 ShipManager 空槽位 reduce 崩溃防御
- **现象**：舰娘未携带装备或 `slots` 为空数组时，`cShip.slots.reduce(function(x,y){return x+y;})` 抛出 `TypeError: Reduce of empty array with no initial value`，导致 `api_port/port` 在第 99 行中断，提督名与资材无法被写入。
- **解决方案**：在 `ShipManager.js` 中打上安全判断补丁：`(Array.isArray(cShip.slots) && cShip.slots.length) ? cShip.slots.reduce(function(x,y){return (x||0)+(y||0);}, 0) : 0`。

### 6.9 切换主题时 api_start2/getData 触发 APIError 根因与修复
- **现象**：切换主题重新加载 iframe 时，弹出「KC3改遭遇游戏数据错误：在尝试处理 api_start2/getData 游戏数据时遇到错误」。
- **根因**：
  1. POI Redux Store 的 `const` 切片中，舰船改修数据存储在 `$shipUpgrades` 字段中；
  2. 原先合成的 `masterApiData` 缺失 `api_mst_shipupgrade`，导致 `RemodelDb.js` 在执行校验逻辑时读取 `masterData.api_mst_shipupgrade.length` 抛出 `TypeError: Cannot read properties of undefined (reading 'length')`，被 `Request.js` 捕获并触发了全局 `APIError` 告警；
  3. `Kcsapi['api_start2']` 中存在未初始化的 `maps` 和 `newCounts` 越界潜在风险。
- **解决方案**：
  1. 在 `har-adapter.es` 的 `syncCurrentPoiGameState` 中完整补充 `api_mst_shipupgrade`、`api_mst_shipgraph`、`api_mst_equip_exslot` 等全套图鉴字段；
  2. 在 `RemodelDb.js` 的 `requireUpdate` 与 `$.each` 遍历中增加多重数组防御；
  3. 在 `Kcsapi['api_start2']` 中对 `RemodelDb.init` 和 `maps` 状态处理增加全面安全防护。

### 6.10 移除默认横版与竖版主题
- **调整**：原生 KC3 的默认横版与竖版属于早期 Chrome DevTools 专用纯表格布局，在现代 Electron 窗口下比例失调且无立绘/壁纸支持。已从主题列表中彻底剔除，精简聚焦于体验优秀的四大主题：夏色（经典默认）、紫（吹雪主题）、月光（暗色炫彩）、极简（紧凑轻量）。

### 6.11 主题背景深度适配 POI 深色模式
- **现象**：原生主题受 Bootstrap 影响，页面 `body` 默认为纯白色或高亮浅紫（`#BEA3FB`），在 POI 深色界面中极其突兀刺眼。
- **解决方案**：
  1. **夏色 (Natsuiro)**：将全局背景设置为深色 `#171923`，等待遮罩优化为深色卡片 `#202430`，与面板海图壁纸及 POI 界面无缝衔接；
  2. **紫 (Murasaki)**：将亮紫底色调整为高贵优雅的暗夜紫 `#1e1b2e`，保留吹雪全身立绘与专属紫色控件，完美融合暗色环境；
  3. **月光 (Moonlight)**：适配深邃星空底色 `#111418`，等待框调整为深灰 `#1c2127`；
  4. **极简 (Plain)**：将白底改换为 POI 风格深色卡片 `#171923` / `#1f2430`，四周增设柔和边框与阴影，打造现代化紧凑信息板。

### 6.12 视口双模态自适应缩放与统一 SVG 矢量美术体系
- **视口自适应引擎**：
  1. 使用 `ResizeObserver` 动态监听主容器视口尺寸变化（宽度与高度）；
  2. 采用双模态策略：
     - **自适应模式（Auto-fit）**：根据当前容器的长宽比自动在宽屏（800px 网格）与侧边栏竖屏（400px 紧凑）之间切换，同时计算无损缩放比例（支持 Contain 完整包含与 Width 铺满宽度），通过 CSS 3D Transform 矩阵缩放，保证任何 DPI 和分屏比例下都不模糊变形；
     - **自定义缩放模式（Custom）**：提供 50% ~ 200% 平滑调节滑块，满足不同显示器分辨率的个性化需求；
  3. 配置参数自动持久化保存于 `localStorage['kc3_poi_plugin_settings']`。
- **独立设置弹窗 (`SettingsModal.es`)**：
  - 单独增设设置按钮，呼出暗色毛玻璃设置弹窗，整合主题切换、自适应规则、缩放滑块、排版方向锁定、大破进击拦截（Taiha Blocker）、实时台词字幕（Subtitles）、母港同步等核心开关。
- **统一纯矢量 SVG 美术体系**：
  - 彻底清理整套系统中的所有 Unicode Emoji 字符；
  - 引入高精度统一规范的纯 SVG 矢量图标（`Icons.es`），保证深色模式下的精致视觉统一感。

### 6.13 全量简体中文本地化与运行时智能翻译引擎
- **背景**：原版 KC3 存在大量历史残留的硬编码英文页面（如战略室签名生成、数据备份、活动统计、对比分析等），即使选择简体中文（`scn`），这些页面仍然直接显示大段英文。
- **三位一体彻底解决方案**：
  1. **高频界面源码彻底中文化**：
     - 全面重构 `badge.html` 与 `badge.js`，将签名档生成页面的标题、功能说明、字段选项、数据源选项、导出逻辑与动态状态文本全部翻译为地道简体中文；
     - 统一战略室 15 个硬编码英文 Tab 的主标题为标准 `class="i18n"`，与侧边栏中文菜单完全一致；
     - 深度重构 `databackup.html`、`compare.html`、`eventstats.html`、`expedscorer.html`、`expedtable.html` 中的表单与核心控件为标准中文。
  2. **运行时智能翻译兜底引擎 (`Translation.js`)**：
     - 在 `KC3Translation.execute()` 中注入 `autoLocalizeDOM(root)` 引擎，内置丰富的专业舰娘与 KC3 术语词典及模式匹配规则；
     - 借助高性能 `TreeWalker` 扫描页面所有可见文本节点、按钮 `value`、输入框 `placeholder`、下拉框 `option` 与提示 `title`，毫秒级就地汉化；
     - 挂载 `MutationObserver` 针对 DOM 动态修改与异步 ajax 插入进行实时拦截与增量汉化，彻底终结任何未带 `i18n` class 的硬编码英文残留；
     - 在 `StrategyTab.prototype.apply` 中增加显式触发点，确保每个 Tab 加载及执行完毕后 100% 呈现标准简体中文。
  3. **词库全量补全**：
     - 同步扩充 `terms.json` 与 `terms_extend.json`，确保核心术语双向互通。

### 6.14 零侵入沙盒化与多插件互不干扰架构（完美兼容砍口垒汉化计划PLUS）
- **根因分析**：
  1. 之前 `game-overlay.es` 尝试对游戏的 `webview` 执行 `executeJavaScript` 注入全屏拦截 DOM 和事件监听，破坏了汉化插件（`poi-plugin-kancolle-chs`）对游戏 `main.hack.js` 的精准注入与渲染管道；
  2. `voice-monitor.es` 监听了 `session.webRequest.onCompleted`，与网络代理层产生非预期干扰；
  3. `chrome-shim.es` 在 POI 主窗口暴力覆盖了全局 `window.chrome`。
- **治理措施**：
  1. 彻底停用 `gameOverlay` 对游戏 `webview` 的外部 DOM 注入，停用 `voiceMonitor` 对全局网络层的拦截；
  2. 保护 POI 宿主环境的 `window.chrome`，仅在 KC3 自身的 `iframe` 沙盒内部提供扩展能力；
  3. 使 KC3 成为 100% 纯净、被动接收标准 POI 事件的独立沙盒插件，与砍口垒汉化计划PLUS 及所有其他插件完美共存。

### 6.15 全量 Master 动态继承与长效防崩免疫机制
- **动态跟随游戏维护更新**：
  1. 游戏维护后下发的真实 `/kcsapi/api_start2/getData` 完整转发入 KC3；
  2. `syncCurrentPoiGameState()` 自动动态继承 POI Redux Store 中新增的所有 `api_mst_*` 扩展字段；
  3. 在 `Request.js` 中打上非阻断防护，吸收未知新字段或实验性字段解析异常，坚决不再弹出粉红阻断性错误弹窗。

### 6.16 移除截图、声音、尺寸适配按钮
- 原生面板自带的 `.btn_ss1`（截图相机）、`.btn_mute`（声音喇叭）、`.btn_resize`（尺寸适配）由 POI 原生能力接管。在所有主题中通过 CSS `display: none !important;` 并于 DOM 就绪后直接移除，保持界面整洁干练。

### 6.17 视口缩放顶部锚定防向上溢出与宽高独立缩放
- **顶部锚定**：将主容器布局调整为 `alignItems: 'flex-start'`, `overflow: 'auto'`，iframe 锚定在绝对定位 `top: 0, left: 0`，配合物理尺寸包裹容器，缩放大时支持自然向下滚动，彻底消除顶部被向上溢出裁剪的缺陷；
- **宽高独立调节**：在设置面板中增设 `customZoomX`（宽度缩放）与 `customZoomY`（高度缩放），并提供「锁定宽高比」联动开关，兼顾等比缩放与分屏拉伸需求。

### 6.18 优化紫（Murasaki）主题视觉体验
- 移除了 `murasaki.css` 中 `body` 背景的少女图（`fubuki_bg.png`），保留深邃优雅的暗夜紫纯色背景（`#1e1b2e`），极大提升了各项舰娘数值与图表的辨识度。

### 6.19 彻底修复加载时图标破损裂图闪现
- **根因**：原版主题 JS 将部分状态图标（如 `fleet_rengo`、`status_repair` 的 check.png 等）硬编码写成了绝对路径 `"/assets/img/ui/..."`，在 Electron 本地环境触发 404；且 HTML 模板初始存在无 `src` 的空 `<img/>` 标签。
- **解决**：
  1. 在 `commons.js` 头部劫持 jQuery 的 `$.fn.attr`，将 `"/assets/..."` 自动转接为正确的相对路径 `../../../../assets/...`；
  2. 修复所有主题 HTML 初始空 `<img>` 标签，赋予合法的 `empty.png` 占位符；
  3. 注入全局 CSS 规则：`img:not([src]), img[src=""] { opacity: 0 !important; visibility: hidden !important; }`，彻底根除任何破损图片图标闪现。



### 6.20 彻底清除「面板重启提醒 / 防止内存溢出」遗留弹窗
- **背景**：原版 KC3 改在 2016 年针对 Chrome 浏览器的 DevTools 内存泄漏问题设置了默认 120 分钟的「面板重启提醒（PanelReloadReminder）」定时器，在 POI 环境下不仅毫无必要，还会弹窗打扰提督正常游玩。
- **治理措施**：
  1. `ConfigManager.js`：将默认 `pan_reloadreminder_start` 改为 `0`，并在配置载入阶段强制置零；
  2. `natsuiro.js` / `murasaki.js` / `moonlight.js`：移除定时器绑定代码，并在 `ModalBox` 通用弹窗入口增加硬性拦截（凡标题匹配“面板重启提醒”或含“重启提醒”一律直接 return false）；
  3. `commons.js`：挂载全局 DOM 防护钩子，毫秒级侦测并静默销毁任何残余的重启提醒对话框。

### 6.21 未翻译任务原生内容智能回退机制
- **需求**：游戏更新或活动开启后，新增任务在 KC3 本地词库（quests.json）中尚未建立对应翻译时，原版会统一显示为占位符「未翻译的任务（Untranslated Quest）」及提示「该任务还没有翻译数据，在数据更新之前只能在游戏内查看」，导致提督无法直接在面板中了解任务内容。
- **解决机制**：
  1. `Quest.js` 增强数据模型：在 `KC3Quest` 中持久化存储游戏下发的 `this.name`（对应 `api_title`）与 `this.desc`（对应 `api_detail`），并增加 `getGameTitle()` 与 `getGameDesc()`；
  2. 多级数据源级联回退：
     - **第一优先级**：KC3 官方/扩展汉化词库精校翻译；
     - **第二优先级**：从 `api_get_member/questlist` 接收到的原生游戏任务标题与描述（若提督开启了汉化插件，则直接呈现汉化插件注入的文本；若未开启则直接呈现日文官方原版文本）；
     - **第三优先级**：跨上下文从 POI 全局 Redux Store（`state.info.quests`）实时读取任务 detail；
  3. 深度贯穿所有主题：在 `QuestManager.buildHtmlTooltip`、`natsuiro`、`murasaki`、`moonlight`、`plain` 及战略室任务流图（`flowchart`）中全量接入动态回退，告别冰冷无意义的占位符。
