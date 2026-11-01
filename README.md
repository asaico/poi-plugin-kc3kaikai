# KC3改改 (poi-plugin-kc3kaikai)

[![npm version](https://img.shields.io/npm/v/poi-plugin-kc3kaikai.svg)](https://www.npmjs.com/package/poi-plugin-kc3kaikai)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![poi plugin](https://img.shields.io/badge/poi-plugin-48bb78.svg)](https://poi.io)
[![KC3Kai Core](https://img.shields.io/badge/KC3Kai%20Core-35.8.2-63b3ed.svg)](https://github.com/KC3Kai/KC3Kai)

《舰队Collection》经典辅助工具 **KC3改 (KC3Kai)** 的 POI 桌面端全功能深度移植插件。

在完整保留 KC3改 原汁原味四大经典监控面板（夏色、紫、月光、极简）与 50+ 功能标签页独立战略室的同时，针对 POI 架构进行了深度现代化重构与沙盒安全适配。

---

## 👥 作者与鸣谢

* **KC3改 原作团队**：[KC3Kai Development Team](https://github.com/KC3Kai/KC3Kai)
* **POI 移植与适配**：[泉浅漪 (asaico)](https://github.com/asaico)

---

## ✨ 核心特性

1. **原汁原味四大经典主题面板**：
   * **夏色 (Natsuiro)**：经典默认海图壁纸风格；
   * **紫 (Murasaki)**：高贵优雅吹雪暗夜紫配色，高对比度数值排版；
   * **月光 (Moonlight)**：暗黑极简炫彩风格；
   * **极简 (Plain)**：紧凑轻量，完美融入 POI 深色卡片 UI。
2. **完整 50+ 标签页独立战略室 (Strategy Room)**：
   * 独立窗口多任务浏览，不受 POI 侧边栏尺寸限制；
   * 舰娘全属性图鉴、装备列表、明石改修工场日历、出击海图战绩与掉落统计、建造与大建记录、资源增长曲线、任务流图与活动锁船规划等。
3. **战斗预测与大破预警**：
   * 内置 KC3Kai 官方成熟的战斗预测演算中枢（昼夜战判定、支援伤害、MVP推算与大破监测）。
4. **长效防崩与智能回退**：
   * **全量 Master 动态继承**：自动从 POI Redux Store 与游戏响应中继承新船、新装备与新改修，例行维护零报错；
   * **未翻译任务原生智能回退**：官方词库尚未录入新任务时，自动提取游戏原生标题与描述（支持自动继承汉化插件文本），告别占位符。
5. **视口防溢出与滚动锁定**：
   * **锁定窗口滚动**：滚轮切换队伍或滑动列表时，视口稳固不乱跳；
   * **防向上溢出**：顶部绝对锚定，缩放过大时自然向下滚动，不裁剪顶部标题栏；
   * **宽高独立自由缩放**：支持窗口自适应（Contain 包含 / Width 铺满）与 50% ~ 200% 自定义缩放。
6. **零侵入与多插件共存**：
   * 采用纯净 iframe 沙盒隔离与 HAR 管道被动接收机制，与「砍口垒汉化计划PLUS」及其他 POI 插件 100% 和谐共存。

---

## 📦 安装与启用

### 方式 1：通过 POI 插件管理器安装（推荐）
在 POI 设置 ->「插件」页面的搜索栏中搜索并安装：
```text
poi-plugin-kc3kaikai
```

### 方式 2：本地源码手动安装（开发者）
克隆本仓库并软链接至 POI 插件目录：
```bash
git clone https://github.com/asaico/poi-plugin-kc3kaikai.git
# macOS 软链接示例
ln -s "$(pwd)/poi-plugin-kc3kaikai" "$HOME/Library/Application Support/poi/plugins/node_modules/poi-plugin-kc3kaikai"
```
重启 POI 后，在「设置」->「插件」中启用 **KC3改改** 即可。

---

## 🔄 官方数据同步

当 KC3Kai 官方更新了最新海图航线点位 (`edges.json`)、改修工场日历 (`akashi.json`) 或简体中文任务词库时，在插件目录下运行：
```bash
npm run update:data
```
脚本将自动从上游官方 GitHub 仓库下载最新数据并写入本地，刷新插件即可生效。更多同步策略详见 [UPSTREAM_SYNC_GUIDE.md](UPSTREAM_SYNC_GUIDE.md)。

---

## 🔒 隐私与安全性保障

* **零外部追踪**：本插件不包含任何第三方分析脚本、外链上报或遥测收集；
* **本地沙盒运行**：所有舰娘数据、战果统计均持久化保存在用户本地浏览器 IndexedDB 中，绝不上载至任何云端服务器；
* **环境安全**：源码已严格剥离任何开发者本地敏感环境路径与个人凭据，适合公共审计与透明开源。

---

## 📄 开源许可证

本项目基于 [MIT License](LICENSE) 开源。
