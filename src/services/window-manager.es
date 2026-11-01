/**
 * window-manager.js
 * 
 * 负责管理独立的 Electron 窗口：
 * 1. KC3 完整战略室 (Strategy Room)
 * 2. 独立悬浮监控面板 (Floating DevTools Panel)
 */
import path from 'path';
import url from 'url';

class WindowManager {
  constructor() {
    this.strategyWindow = null;
    this.floatingPanelWindow = null;
    this.settingsWindow = null;
    this.pluginDir = path.resolve(__dirname, '../../');
  }

  getBrowserWindowConstructor() {
    try {
      const electron = window.require ? window.require('electron') : null;
      if (electron && electron.remote && electron.remote.BrowserWindow) {
        return electron.remote.BrowserWindow;
      }
      if (window.require) {
        try {
          const remoteModule = window.require('@electron/remote');
          if (remoteModule && remoteModule.BrowserWindow) return remoteModule.BrowserWindow;
        } catch (_) {}
      }
    } catch (e) {
      console.warn('[WindowManager] Could not resolve BrowserWindow via remote:', e);
    }
    return null;
  }

  /**
   * 打开 KC3 战略室独立窗口
   * @param {string} [tabId] 可选的初始页面标签，如 'profile', 'ships', 'gears', 'akashi', 'maps'
   */
  openStrategyRoom(tabId = '') {
    const hash = tabId ? `#${tabId}` : '';
    const strategyPath = path.join(this.pluginDir, 'kc3', 'pages', 'strategy', 'strategy.html');
    const targetUrl = url.pathToFileURL(strategyPath).href + hash;

    if (this.strategyWindow && !this.strategyWindow.isDestroyed()) {
      this.strategyWindow.show();
      this.strategyWindow.focus();
      if (tabId) {
        this.strategyWindow.loadURL(targetUrl);
      }
      return this.strategyWindow;
    }

    const BrowserWindow = this.getBrowserWindowConstructor();
    if (BrowserWindow) {
      this.strategyWindow = new BrowserWindow({
        title: 'KC3改 战略室',
        width: 1280,
        height: 860,
        minWidth: 960,
        minHeight: 640,
        webPreferences: {
          nodeIntegration: false,
          contextIsolation: false,
          webSecurity: false,
          allowRunningInsecureContent: true,
        },
      });

      this.strategyWindow.loadURL(targetUrl);

      this.strategyWindow.on('closed', () => {
        this.strategyWindow = null;
      });

      return this.strategyWindow;
    } else {
      console.info('[WindowManager] Fallback window.open for Strategy Room');
      window.open(targetUrl, 'kc3_strategy_room', 'width=1280,height=860,menubar=no,toolbar=no');
      return null;
    }
  }

  /**
   * 打开独立悬浮面板窗口
   * @param {string} theme 主题名，例如 'natsuiro', 'murasaki', 'moonlight', 'plain'
   */
  openFloatingPanel(theme = 'natsuiro') {
    const themePath = path.join(this.pluginDir, 'kc3', 'pages', 'devtools', 'themes', theme, `${path.basename(theme)}.html`);
    const targetUrl = url.pathToFileURL(themePath).href;

    if (this.floatingPanelWindow && !this.floatingPanelWindow.isDestroyed()) {
      this.floatingPanelWindow.show();
      this.floatingPanelWindow.focus();
      this.floatingPanelWindow.loadURL(targetUrl);
      return this.floatingPanelWindow;
    }

    const isHorizontal = theme === 'natsuiro' || theme === 'murasaki' || theme === 'moonlight';
    const width = isHorizontal ? 820 : 460;
    const height = isHorizontal ? 500 : 780;

    const BrowserWindow = this.getBrowserWindowConstructor();
    if (BrowserWindow) {
      this.floatingPanelWindow = new BrowserWindow({
        title: `KC3改 监控面板 [${theme}]`,
        width: width,
        height: height,
        minWidth: 380,
        minHeight: 320,
        alwaysOnTop: false,
        webPreferences: {
          nodeIntegration: false,
          contextIsolation: false,
          webSecurity: false,
          allowRunningInsecureContent: true,
        },
      });

      this.floatingPanelWindow.loadURL(targetUrl);

      this.floatingPanelWindow.on('closed', () => {
        this.floatingPanelWindow = null;
      });

      return this.floatingPanelWindow;
    } else {
      console.info('[WindowManager] Fallback window.open for Floating Panel');
      window.open(targetUrl, 'kc3_floating_panel', `width=${width},height=${height},menubar=no,toolbar=no`);
      return null;
    }
  }

  /**
   * 打开独立设置窗口（突破插件容器限制，支持多分类管理）
   */
  openSettingsWindow() {
    const settingsPath = path.join(this.pluginDir, 'kc3', 'pages', 'settings', 'plugin_settings.html');
    const targetUrl = url.pathToFileURL(settingsPath).href;

    if (this.settingsWindow && !this.settingsWindow.isDestroyed()) {
      this.settingsWindow.show();
      this.settingsWindow.focus();
      return this.settingsWindow;
    }

    const BrowserWindow = this.getBrowserWindowConstructor();
    if (BrowserWindow) {
      this.settingsWindow = new BrowserWindow({
        title: 'KC3改 插件配置与选项',
        width: 740,
        height: 620,
        minWidth: 600,
        minHeight: 480,
        backgroundColor: '#171923',
        webPreferences: {
          nodeIntegration: false,
          contextIsolation: false,
          webSecurity: false,
          allowRunningInsecureContent: true,
        },
      });

      this.settingsWindow.loadURL(targetUrl);

      this.settingsWindow.on('closed', () => {
        this.settingsWindow = null;
      });

      return this.settingsWindow;
    } else {
      console.info('[WindowManager] Fallback window.open for Settings');
      window.open(targetUrl, 'kc3_settings_window', 'width=740,height=620,menubar=no,toolbar=no');
      return null;
    }
  }

  sendToAll(packet) {
    const windows = [this.strategyWindow, this.floatingPanelWindow, this.settingsWindow];
    windows.forEach((win) => {
      if (win && !win.isDestroyed() && win.webContents) {
        try {
          const jsonStr = JSON.stringify(packet);
          win.webContents.executeJavaScript(`
            try {
              window.postMessage(${jsonStr}, '*');
            } catch (_) {}
          `);
        } catch (_) {}
      }
    });
  }

  closeAll() {
    if (this.strategyWindow && !this.strategyWindow.isDestroyed()) {
      this.strategyWindow.close();
    }
    if (this.floatingPanelWindow && !this.floatingPanelWindow.isDestroyed()) {
      this.floatingPanelWindow.close();
    }
    if (this.settingsWindow && !this.settingsWindow.isDestroyed()) {
      this.settingsWindow.close();
    }
    this.strategyWindow = null;
    this.floatingPanelWindow = null;
    this.settingsWindow = null;
  }
}

export const windowManager = new WindowManager();
