#!/bin/bash
set -e

# 确保在脚本所在目录执行
cd "$(dirname "$0")"

echo "======================================================"
echo "   KC3改改 (poi-plugin-kc3kaikai) - npm 自动发布脚本"
echo "======================================================"
echo ""

# 1. 检查 Node.js 与 npm 环境
if ! command -v npm &> /dev/null; then
    echo "❌ 错误: 未检测到 npm 环境，请先安装 Node.js！"
    exit 1
fi

# 2. 检查 npm 官方源设置（自动保证使用官方源发布，避免镜像源无法写入）
CURRENT_REGISTRY=$(npm config get registry)
echo "ℹ️  当前配置的 registry: $CURRENT_REGISTRY"
if [[ "$CURRENT_REGISTRY" != *"registry.npmjs.org"* ]]; then
    echo "⚠️  检测到当前不是 npm 官方源，正在切换至官方源执行发布..."
fi
NPM_REGISTRY="https://registry.npmjs.org/"

# 3. 检查登录状态
echo "ℹ️  正在检查 npm 登录认证状态..."
if ! npm whoami --registry="$NPM_REGISTRY" &> /dev/null; then
    echo ""
    echo "⚠️  当前尚未登录 npm 账号，现在为您启动登录流程..."
    echo "👉 接下来将打开浏览器完成授权，或根据提示输入您的 npm 用户名、密码与邮箱："
    echo ""
    npm login --registry="$NPM_REGISTRY"
fi

LOGGED_USER=$(npm whoami --registry="$NPM_REGISTRY")
echo "✅ 登录成功！当前 npm 身份: $LOGGED_USER"
echo ""

# 4. 读取当前包信息
PKG_NAME=$(node -p "require('./package.json').name")
PKG_VERSION=$(node -p "require('./package.json').version")

echo "📦 准备发布的包名: $PKG_NAME"
echo "🔖 当前版本号:     $PKG_VERSION"
echo ""

# 5. 检查版本是否已存在于线上
ONLINE_VERSION=$(npm view "$PKG_NAME@$PKG_VERSION" version --registry="$NPM_REGISTRY" 2>/dev/null || true)
if [ "$ONLINE_VERSION" = "$PKG_VERSION" ]; then
    echo "⚠️  npm 线上已存在版本 $PKG_VERSION，无法重复发布相同版本号！"
    echo "请选择是否自动升级版本："
    echo "  1) 升级补丁版本 (patch, 如 1.0.0 -> 1.0.1) [推荐]"
    echo "  2) 升级小版本   (minor, 如 1.0.0 -> 1.1.0)"
    echo "  3) 取消发布"
    read -p "请输入选项 (1/2/3): " BUMP_CHOICE
    case $BUMP_CHOICE in
        1)
            npm version patch --no-git-tag-version
            PKG_VERSION=$(node -p "require('./package.json').version")
            echo "✅ 版本已升级为: $PKG_VERSION"
            ;;
        2)
            npm version minor --no-git-tag-version
            PKG_VERSION=$(node -p "require('./package.json').version")
            echo "✅ 版本已升级为: $PKG_VERSION"
            ;;
        *)
            echo "已取消发布。"
            exit 0
            ;;
    esac
fi

# 6. 打包预检 (dry-run)
echo "ℹ️  正在执行打包白名单与完整性预检..."
npm pack --dry-run
echo "✅ 打包预检通过！"
echo ""

# 7. 确认发布
echo "------------------------------------------------------"
echo " 即将正式发布:"
echo "   包名称:   $PKG_NAME"
echo "   发布版本: $PKG_VERSION"
echo "   发布账号: $LOGGED_USER"
echo "   发布源:   $NPM_REGISTRY"
echo "------------------------------------------------------"
read -p "确认现在立即推送到 npm 吗？(y/N): " CONFIRM
if [[ "$CONFIRM" != "y" && "$CONFIRM" != "Y" && "$CONFIRM" != "yes" ]]; then
    echo "已取消发布。"
    exit 0
fi

echo ""
echo "🚀 正在向 npm 官方源上传并发布中，请稍候..."
npm publish --access public --registry="$NPM_REGISTRY"

echo ""
echo "======================================================"
echo "🎉 恭喜！KC3改改 已成功发布至 npm 官方注册表！"
echo "📦 包名:      $PKG_NAME"
echo "🔖 版本:      $PKG_VERSION"
echo "🔗 npm 主页:  https://www.npmjs.com/package/$PKG_NAME"
echo "✨ POI 用户现在可以直接在客户端插件中心搜索「$PKG_NAME」或「KC3改改」安装使用了！"
echo "======================================================"
