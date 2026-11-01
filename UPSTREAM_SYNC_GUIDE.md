# KC3改 (KC3Kai) 官方后续更新同步与维护指南

本文档专门解答并指导：**当 KC3改 (KC3Kai) 官方在 GitHub 发布后续更新时，本 POI 移植版插件该如何高效、稳妥地进行同步升级。**

---

## 1. 架构隔离原理：为什么升级极其简单？

本插件采用了**严格分层架构**，在工程结构上实现了物理隔离：

```
poi-plugin-kc3/
├── src/                      # 【完全隔离】POI 专属宿主与适配层（官方永远不会改动这里）
│   ├── adapter/              # HAR 网络转换器、Chrome API 垫片
│   ├── services/             # 独立战略室窗口管理
│   └── views/                # React 主面板、设置面板、纯矢量 SVG 图标库
│
└── kc3/                      # 【可随官方更新】KC3 运行时核心目录
    ├── data/                 # 静态数据文件 (akashi.json, edges.json 等，可随时覆盖)
    ├── library/              # 核心计算库 (Kcsapi, BattlePrediction 等，已加安全防崩垫片)
    └── pages/                # 战略室页面与监控面板主题
```

* **外部适配层 (`src/`)**：100% 独立于 KC3 源码。无论上游官方如何大改，**外部 React、设置、窗口管理、HAR 监听代码都不会受到任何影响**。
* **内嵌运行时 (`kc3/`)**：绝大多数文件与官方原版保持一致，仅在少数关键节点打上了防御性补丁。

---

## 2. 三种更新场景与应对策略

| 场景类型 | 典型场景 | 推荐操作 | 预计耗时 |
| :--- | :--- | :--- | :--- |
| **场景一：日常游戏维护更新** | 舰C官方例行维护、开启新活动、上线新船/新装备/新任务 | **无需任何操作**（全自动动态继承与原生兜底） | **0 秒** |
| **场景二：KC3 官方数据更新** | 官方更新了海图带路点 (`edges.json`)、改修表 (`akashi.json`)、精校任务翻译 (`quests.json`) | 运行 **`npm run update:data`** 一键拉取最新 JSON | **10 秒** |
| **场景三：KC3 核心代码大版本** | 上游发布重大 Release（如 35.9.0），更新了战斗预测逻辑、索敌公式或新增战略室功能 | **Git 3-Way Merge** 或 **Release 覆盖 + 补丁核对** | **5 分钟** |

---

## 3. 场景一：日常游戏维护（为什么日常完全免维护？）

很多提督担心“游戏一维护插件就报错”，在本插件的架构下**完全无需担心**：
1. **全量 Master 动态继承**：
   * 游戏维护后下发的 `/kcsapi/api_start2/getData` 会经由 HAR 管道完整转发给 KC3。
   * 即使后开插件，`har-adapter.es` 也会动态从 POI 全局 Redux Store (`state.const`) 提取游戏当前最新的 Master 数据，KC3 立即认识新舰娘和新装备。
2. **新任务原生智能回退机制**：
   * 即使 KC3 官方词库尚未录入新任务翻译，插件也会立即动态回退读取游戏下发的原生标题与说明（若开启了砍口垒汉化插件，汉化后的文本直接无缝呈现），绝不会白屏或显示占位符。
3. **未知字段吸收容错**：
   * 核心模块打上了非阻断防护，遇到游戏新增的未知属性会自动静默吸收，绝不弹出粉红阻断错误。

---

## 4. 场景二：一键同步官方最新数据源与词库

当官方在 GitHub 更新了活动海图航线、明石改修日历或任务翻译时，无需修改任何代码：

### 方式 A：运行一键同步脚本（推荐）
在终端进入插件目录，执行：
```bash
npm run update:data
```
脚本将自动连接 GitHub Raw（内置镜像源容灾），自动下载最新数据并写入：
* `kc3/data/akashi.json`（改修工场日历）
* `kc3/data/edges.json`（海图点位与航线分支）
* `kc3/data/ship_quests.json`（舰娘关联任务）
* `kc3/data/lang/data/scn/quests.json`（简体中文任务库）
* `kc3/data/lang/data/scn/ships.json`（简体中文舰娘名库）
* ...等全套静态资源。
> **生效方式**：下载完成后，在 POI 中重新加载插件或按设置中的「重新载入」即可立即生效。

### 方式 B：手动下载替换
直接访问 [KC3Kai 官方仓库](https://github.com/KC3Kai/KC3Kai/tree/master/src/data) 下载需要的 `.json` 文件，直接丢进 `kc3/data/` 替换同名文件即可。

---

## 5. 场景三：官方核心代码大版本升级指南

当官方发布了新的版本 Tag（例如从 `35.8.2` 升级至 `35.9.0`），涉及核心计算逻辑变更时，建议采用以下流程：

### 推荐工作流：Git 3-Way Merge 分支管理

1. **为本仓库建立上游分支**：
   ```bash
   git remote add upstream https://github.com/KC3Kai/KC3Kai.git
   ```
2. **拉取上游最新版本**：
   ```bash
   git fetch upstream
   ```
3. **将上游 master 或对应 tag 合并到当前分支**：
   ```bash
   git merge upstream/master
   ```
4. **处理极少数冲突**：
   * 由于官方仓库的代码在 `src/` 下，而本插件的核心在 `kc3/` 下，绝大部分文件互不干涉。
   * 若直接把官方 `src/` 覆盖至 `kc3/`，只需要参照下文的【核心补丁速查清单】确认关键防护代码依然存在即可。

---

## 6. 核心补丁速查清单（我们在 kc3/ 中改了什么？）

在官方核心代码全量升级时，只需要关注以下几个打过 POI 兼容补丁的文件：

| 文件路径 | 补丁内容与目的 | 升级核对要点 |
| :--- | :--- | :--- |
| `kc3/library/managers/ShipManager.js` | 舰船无装备或 slots 为空时，防止 `reduce` 空数组抛出 `TypeError` 崩溃 | 保留 `cShip.slots.length ? reduce(...) : 0` 安全三元判断 |
| `kc3/library/objects/Quest.js` | 新增 `this.name`、`this.desc` 字段及 `getGameTitle()` / `getGameDesc()` | 保留读取游戏原生任务标题与描述的方法 |
| `kc3/library/managers/QuestManager.js` | 任务 Tooltip 读取原生任务回退逻辑 | 保留 `getGameTitle()` 级联回退 |
| `kc3/library/modules/RemodelDb.js` | 遍历改修数据时增加数组存在性防御，防止读取 undefined 的 length | 保留对 `api_mst_shipupgrade` 的容错判断 |
| `kc3/library/modules/Translation.js` | 注入 `autoLocalizeDOM(root)` 动态智能汉化引擎 | 保留 TreeWalker 运行时文本翻译兜底 |
| `kc3/library/managers/ConfigManager.js` | 禁用原版的 120 分钟面板重启定时器 | 保留 `pan_reloadreminder_start = 0` |
| `kc3/assets/js/dexie.min.js` 等三方库 | 避免 Electron CommonJS 劫持导致 `window.$` 和 `window.Dexie` 丢失 | 保留末尾兜底 `window.Dexie = Dexie; window.$ = jQuery;` |
| `kc3/pages/devtools/themes/commons.js` | 修复图片路径拼接与隐藏未加载图片闪烁 | 保留全局属性拦截与空图隐藏 CSS 注入 |
| 各主题 `Shipbox.js` | 疲劳值/士气颜色高对比度加粗优化 | 保留 `.ship_morale` 的深灰高对比样式 |

只要确认以上几项核心防御存在，新版 KC3 即可无缝运行在 POI 客户端中！
