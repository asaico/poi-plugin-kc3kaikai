/**
 * update-data.js
 * 
 * KC3改 POI 移植版 - 官方最新数据源与汉化词库一键同步脚本
 * 
 * 功能：
 * 1. 自动从上游官方 GitHub 仓库 (KC3Kai/KC3Kai master 分支) 下载最新的海图点位、改修工场、任务元数据等 JSON；
 * 2. 自动从官方翻译仓库 (KC3Kai/kc3-translations master 分支) 下载最新的简体中文任务、舰娘、装备词库；
 * 3. 严格校验 JSON 合法性，下载失败或内容异常时绝不损坏本地原有数据；
 * 4. 纯原生 Node.js 实现，无额外外部依赖。
 */

const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'kc3', 'data');
const SCN_DIR = path.join(DATA_DIR, 'lang', 'data', 'scn');

// 上游 KC3Kai 核心数据文件列表 (src/data/)
const CORE_DATA_FILES = [
  'akashi.json',
  'edges.json',
  'edges_p1.json',
  'nodes.json',
  'ship_quests.json',
  'quests_meta.json',
  'fud_weekly.json',
  'fud_quarterly.json',
  'seasonal_mstship.json',
  'seasonal_icons.json',
  'abyssal_stats.json',
  'gunfit.json',
  'exp_ship.json',
  'exp_hq.json',
];

// 上游 kc3-translations 简体中文翻译文件列表
const SCN_TRANSLATION_FILES = [
  'quests.json',
  'ships.json',
  'items.json',
  'terms.json',
];

const GITHUB_RAW_BASE = 'https://raw.githubusercontent.com/KC3Kai/KC3Kai/master/src/data';
const TRANSLATION_RAW_BASE = 'https://raw.githubusercontent.com/KC3Kai/kc3-translations/master/data/scn';

// 支持国内与海外 CDN 镜像备选
const MIRRORS = [
  (url) => url,
  (url) => url.replace('https://raw.githubusercontent.com/', 'https://raw.fastgit.org/'),
  (url) => url.replace('https://raw.githubusercontent.com/', 'https://cdn.jsdelivr.net/gh/'),
];

async function downloadWithFallback(primaryUrl) {
  for (const mirrorFn of MIRRORS) {
    const url = mirrorFn(primaryUrl);
    try {
      const resp = await fetch(url, {
        headers: { 'User-Agent': 'poi-plugin-kc3-updater' },
        signal: AbortSignal.timeout(8000),
      });
      if (resp.ok) {
        const text = await resp.text();
        // 校验 JSON 合法性
        JSON.parse(text);
        return text;
      }
    } catch (_) {
      // 切换下一个镜像重试
    }
  }
  throw new Error(`无法从任何源下载: ${primaryUrl}`);
}

async function syncData() {
  console.log('====================================================');
  console.log('  KC3改 POI 移植版 - 官方最新数据与词库同步工具');
  console.log('====================================================\n');

  let successCount = 0;
  let failCount = 0;

  // 1. 同步核心数据文件
  console.log('▶ [1/2] 正在检查并同步 KC3Kai 核心数据 (海图/改修/任务)...');
  for (const file of CORE_DATA_FILES) {
    const targetPath = path.join(DATA_DIR, file);
    const url = `${GITHUB_RAW_BASE}/${file}`;
    process.stdout.write(`  - 正在获取 ${file.padEnd(24)} `);
    try {
      const content = await downloadWithFallback(url);
      fs.writeFileSync(targetPath, content, 'utf8');
      console.log('✓ [更新成功]');
      successCount++;
    } catch (err) {
      console.log('✗ [保持本地]');
      failCount++;
    }
  }

  // 2. 同步简体中文词库
  console.log('\n▶ [2/2] 正在检查并同步 kc3-translations 简体中文词库...');
  if (!fs.existsSync(SCN_DIR)) {
    fs.mkdirSync(SCN_DIR, { recursive: true });
  }

  for (const file of SCN_TRANSLATION_FILES) {
    const targetPath = path.join(SCN_DIR, file);
    const url = `${TRANSLATION_RAW_BASE}/${file}`;
    process.stdout.write(`  - 正在获取 scn/${file.padEnd(20)} `);
    try {
      const content = await downloadWithFallback(url);
      fs.writeFileSync(targetPath, content, 'utf8');
      console.log('✓ [更新成功]');
      successCount++;
    } catch (err) {
      console.log('✗ [保持本地]');
      failCount++;
    }
  }

  console.log('\n====================================================');
  console.log(`  同步完成: 成功 ${successCount} 个文件, 保持本地 ${failCount} 个文件`);
  console.log('  提示: 数据已成功写入 kc3/data/ 目录，重启 POI 或刷新插件即可生效！');
  console.log('====================================================\n');
}

syncData().catch((err) => {
  console.error('\n同步过程遇到异常:', err);
  process.exit(1);
});
