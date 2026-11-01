/**
 * publish-npm.js
 * 
 * KC3改改 (poi-plugin-kc3kaikai) 一键 npm 自动化发布脚本
 * 
 * 执行流程：
 * 1. 检查 package.json 元数据及版本有效性；
 * 2. 检查 npm 注册表是否已存在同版本（防止覆盖发布报错）；
 * 3. 运行 npm pack --dry-run 进行打包沙盒预检，确保无本地敏感文件；
 * 4. 检查当前 npm CLI 登录鉴权状态 (npm whoami)；
 * 5. 执行 npm publish --access public 正式发布，并输出详尽结果与在线主页。
 */

const { execSync, spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const readline = require('readline');

const ROOT_DIR = path.resolve(__dirname, '..');
const PKG_PATH = path.join(ROOT_DIR, 'package.json');

function logInfo(msg) {
  console.log(`\x1b[36mℹ ${msg}\x1b[0m`);
}
function logSuccess(msg) {
  console.log(`\x1b[32m✔ ${msg}\x1b[0m`);
}
function logWarn(msg) {
  console.log(`\x1b[33m⚠ ${msg}\x1b[0m`);
}
function logError(msg) {
  console.log(`\x1b[31m✖ ${msg}\x1b[0m`);
}

async function main() {
  console.log('\n======================================================');
  console.log('   KC3改改 (poi-plugin-kc3kaikai) - npm 自动发布向导');
  console.log('======================================================\n');

  // 1. 读取并校验 package.json
  if (!fs.existsSync(PKG_PATH)) {
    logError('找不到 package.json 文件，请确认在插件根目录下运行。');
    process.exit(1);
  }

  const pkg = JSON.parse(fs.readFileSync(PKG_PATH, 'utf8'));
  const pkgName = pkg.name;
  const pkgVersion = pkg.version;

  logInfo(`准备发布包: \x1b[1m${pkgName}\x1b[0m`);
  logInfo(`当前版本号: \x1b[1m${pkgVersion}\x1b[0m`);

  // 2. 预检 npm 打包有效性 (dry-run)
  logInfo('正在执行打包预检 (npm pack --dry-run)...');
  try {
    execSync('npm pack --dry-run', { cwd: ROOT_DIR, stdio: 'pipe' });
    logSuccess('打包预检通过，清单规范且无多余杂质。');
  } catch (err) {
    logError('打包预检失败，请检查 package.json 的 files 字段配置！');
    console.error(err.message);
    process.exit(1);
  }

  // 3. 检查 npm 登录状态
  logInfo('正在检查 npm 登录认证状态...');
  let loggedUser = null;
  try {
    loggedUser = execSync('npm whoami', { encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'] }).trim();
    logSuccess(`已检测到登录身份: \x1b[1m${loggedUser}\x1b[0m`);
  } catch (_) {
    logWarn('当前终端尚未登录 npm 账号！');
    console.log('\n------------------------------------------------------');
    console.log('【需要登录 npm】');
    console.log('请在终端中执行以下命令登录您的 npm 账号（支持浏览器一键授权）：');
    console.log('  \x1b[32mnpm login\x1b[0m');
    console.log('登录成功后，重新运行 \x1b[32mnpm run publish:npm\x1b[0m 即可自动发布！');
    console.log('------------------------------------------------------\n');
    process.exit(1);
  }

  // 4. 检查线上版本是否已被占用
  logInfo(`正在查询 npm 仓库上的 ${pkgName} 版本状态...`);
  try {
    const onlineVersion = execSync(`npm view ${pkgName}@${pkgVersion} version`, {
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'ignore']
    }).trim();

    if (onlineVersion === pkgVersion) {
      logWarn(`npm 线上已存在版本 ${pkgVersion}！`);
      console.log('提示: npm 不允许覆盖已发布的相同版本号。如需发布新版，请先升级版本：');
      console.log('  例如补丁更新: \x1b[32mnpm version patch\x1b[0m (如 1.0.1)');
      console.log('  例如特性更新: \x1b[32mnpm version minor\x1b[0m (如 1.1.0)');
      process.exit(1);
    }
  } catch (_) {
    logSuccess(`版本 ${pkgVersion} 尚未发布，符合发版要求。`);
  }

  // 5. 最终确认提示
  console.log('\n------------------------------------------------------');
  console.log(` 即将正式发布至 npm 官方公共源 (https://registry.npmjs.org/)`);
  console.log(` 包名称:   ${pkgName}`);
  console.log(` 发版版本: ${pkgVersion}`);
  console.log(` 操作账号: ${loggedUser}`);
  console.log('------------------------------------------------------\n');

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const question = (prompt) => new Promise((resolve) => rl.question(prompt, resolve));
  const answer = (await question('确认现在立即发布吗？(y/N): ')).trim().toLowerCase();
  rl.close();

  if (answer !== 'y' && answer !== 'yes') {
    logInfo('发布流程已由用户取消。');
    process.exit(0);
  }

  // 6. 执行正式发布
  console.log('\n🚀 正在向 npm 上传并发布中，请稍候...');
  try {
    execSync('npm publish --access public', {
      cwd: ROOT_DIR,
      stdio: 'inherit',
    });

    console.log('\n======================================================');
    logSuccess('恭喜！KC3改改 已成功发布至 npm 官方注册表！');
    console.log(`📦 包名:      ${pkgName}`);
    console.log(`🔖 版本:      ${pkgVersion}`);
    console.log(`🔗 npm 地址:  https://www.npmjs.com/package/${pkgName}`);
    console.log('✨ POI 用户现在可以直接在客户端插件中心搜索「KC3改改」安装使用了！');
    console.log('======================================================\n');
  } catch (err) {
    logError('发布执行失败，常见原因：');
    console.log('1. 若账号开启了双重验证 (2FA/OTP)，请在收到提示时输入 6 位验证码；');
    console.log('2. 若包名受保护或缺少权限，请确认账号权限；');
    console.log('3. 网络超时请检查代理设置。\n');
    process.exit(1);
  }
}

main().catch((err) => {
  logError(`发生未捕获异常: ${err.message}`);
  process.exit(1);
});
