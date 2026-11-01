/**
 * index.es
 * 
 * KC3改 (KC3Kai) poi 插件生命周期入口与导出
 * 严格保持非侵入式设计，不干扰 POI 宿主、游戏 webview 及其他插件（如汉化插件）的正常运行
 */
import { MainPanel } from './src/views/MainPanel.es';
import { harAdapter } from './src/adapter/har-adapter.es';
import { windowManager } from './src/services/window-manager.es';
import './src/adapter/chrome-shim.es';

// 导出在 poi 界面中显示的 React 主组件
export const reactClass = MainPanel;

// 是否在 poi 标签栏中显示
export const show = true;

// 窗口模式（false 为内嵌在 poi 主窗口标签页中，用户也可随时在顶部按钮一键弹出独立浮窗）
export const windowMode = false;

// 插件被启用时的生命周期钩子
export const pluginDidLoad = async () => {
  console.info('[KC3改] 插件正在加载中...');
  try {
    // 启动网络数据抓取与 HAR 转换分发（完全基于 POI 标准 game.request / game.response 事件，纯被动监听）
    harAdapter.start();

    console.info('[KC3改] 插件已成功初始化就绪（纯净沙盒模式）！');
  } catch (e) {
    console.error('[KC3改] 初始化过程出现异常:', e);
  }
};

// 插件被禁用或卸载时的生命周期钩子
export const pluginWillUnload = async () => {
  console.info('[KC3改] 插件正在卸载清理...');
  try {
    harAdapter.stop();
    windowManager.closeAll();
    console.info('[KC3改] 插件已安全卸载');
  } catch (e) {
    console.warn('[KC3改] 卸载清理异常:', e);
  }
};
