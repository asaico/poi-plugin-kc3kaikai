# 自动化运维与发布脚本说明

本目录包含本插件的核心运维与 npm 发布自动化工具。

---

## 1. npm 发布工具 (`publish-npm.js` / `publish-to-npm.sh`)

### 作用
负责将本插件（`poi-plugin-kc3kaikai`）安全、规范地发布至 npm 官方注册表（`https://registry.npmjs.org/`）。

### 触发方式
* **访达双击**：双击根目录下的 `publish-to-npm.command`；
* **npm 命令**：
  ```bash
  npm run publish:npm
  ```
* **Shell 命令**：
  ```bash
  ./publish-to-npm.sh
  ```

### 关键特性
1. **官方源自动强制**：无论本地是否配置了淘宝或腾讯镜像源，发布时自动指定官方源，防止镜像源只读报错；
2. **免手动鉴权引导**：执行 `npm whoami` 校验，未登录时自动唤起 `npm login` 授权流程；
3. **线上版本防冲突**：查询 npm 官方注册表，若当前版本已存在，交互式提示递增版本（`patch` / `minor`）；
4. **沙盒打包完整性校验**：自动执行 `npm pack --dry-run` 进行白名单过滤与脱敏校验；
5. **公开源模式**：自动附带 `--access public` 参数发布。

---

## 2. 官方数据热同步工具 (`update-data.js`)

### 作用
自动从上游官方 GitHub 仓库（`KC3Kai/KC3Kai` 与 `KC3Kai/kc3-translations`）拉取最新的海图点位、改修工场日历与简体中文任务词库，保持游戏数据常新。

### 触发方式
```bash
npm run update:data
# 或
node scripts/update-data.js
```

### 关键特性
1. **多镜像容灾**：自动内置海外与国内镜像源，网络不畅自动平滑降级；
2. **完整性校验**：下载数据自动执行 `JSON.parse` 校验，绝不覆盖损坏的数据；
3. **热更新生效**：数据写入 `kc3/data/` 目录，重启 POI 或在设置中点击「重新载入」即可立刻生效。
