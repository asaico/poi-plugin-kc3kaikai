/**
 * MainPanel.es
 * 
 * KC3改 (KC3Kai) POI 核心内嵌监控面板
 * 
 * 核心特性：
 * 1. 独立设置窗口与多分类管理：设置可单独弹出为独立 Electron 窗口，彻底不受插件视口尺寸限制；
 * 2. 极致精简顶栏：合并为单行聚合排版，移除独立悬浮窗按钮（POI 自带），大幅降低垂直高度占用；
 * 3. 战略室直达无缝集成至第一行：核心标签页一键直达，支持水平自适应滑动；
 * 4. 彻底防向上溢出：视口顶部对齐 (alignItems: flex-start)，绝对不裁剪顶部；
 * 5. 锁定窗口滚动机制 (lockScroll)：有效拦截外层滚轮冒泡，滚轮切换队伍或列表时视口稳固不乱跳；
 * 6. 支持宽高独立调节 (customZoomX / customZoomY) 与等比锁定自由切换；
 * 7. ResizeObserver 动态视口监听与无损自适应缩放引擎；
 * 8. 纯 SVG 矢量美术体系，零 Emoji 字符，所有翻译纯净地道无括号英文。
 */
import React, { Component } from 'react';
import path from 'path';
import url from 'url';
import { harAdapter } from '../adapter/har-adapter.es';
import { windowManager } from '../services/window-manager.es';
import { SettingsModal } from './SettingsModal.es';
import {
  IconCompass,
  IconSettings,
  IconFitScreen,
} from './Icons';

// 支持的主题配置（纯净中文，彻底剔除括号英文）
const THEMES = [
  { value: 'natsuiro', label: '夏色 - 经典默认' },
  { value: 'murasaki', label: '紫 - 优雅深紫' },
  { value: 'moonlight', label: '月光 - 炫酷暗黑' },
  { value: 'plain', label: '极简 - 紧凑轻量' },
];

// 各主题基准设计视口（横版 vs 竖版）
const THEME_BASE_DIMENSIONS = {
  natsuiro: {
    horizontal: { w: 800, h: 480 },
    vertical: { w: 400, h: 960 },
  },
  murasaki: {
    horizontal: { w: 800, h: 480 },
    vertical: { w: 400, h: 960 },
  },
  moonlight: {
    horizontal: { w: 800, h: 480 },
    vertical: { w: 400, h: 960 },
  },
  plain: {
    horizontal: { w: 800, h: 480 },
    vertical: { w: 400, h: 960 },
  },
};

// 战略室核心高频子页面直达列表
const STRATEGY_TABS = [
  { id: 'profile', label: '提督概况' },
  { id: 'ships', label: '舰娘一览' },
  { id: 'gears', label: '装备一览' },
  { id: 'akashi', label: '改修工场' },
  { id: 'maps', label: '出击记录' },
  { id: 'resources', label: '资源曲线' },
  { id: 'flowchart', label: '任务树图' },
  { id: 'locking', label: '活动锁船' },
  { id: 'badge', label: '签名生成' },
];

export class MainPanel extends Component {
  constructor(props) {
    super(props);

    let savedSettings = {};
    try {
      const raw = localStorage.getItem('kc3_poi_plugin_settings');
      if (raw) savedSettings = JSON.parse(raw);
    } catch (_) {}

    const defaultTheme = localStorage.getItem('kc3_preferred_theme') || savedSettings.theme || 'natsuiro';

    // 获取 KC3 config 中的 alert 设置
    let alertSoundEnabled = true;
    try {
      const kc3cfg = JSON.parse(localStorage.getItem('config') || '{}');
      if (kc3cfg.alert_taiha !== undefined) {
        alertSoundEnabled = !!kc3cfg.alert_taiha;
      }
    } catch (_) {}

    this.state = {
      // 基础显示与主题
      theme: defaultTheme,
      // 缩放适配模式：'auto' (窗口自适应) | 'custom' (自定义滑块)
      zoomMode: savedSettings.zoomMode || 'auto',
      // 自适应规则：'contain' (完整包含) | 'width' (铺满宽度)
      autoFitMode: savedSettings.autoFitMode || 'contain',
      // 排版方向：'auto' (自动感应) | 'horizontal' (强制横版) | 'vertical' (强制竖版)
      orientationLock: savedSettings.orientationLock || 'auto',
      // 自定义宽高缩放比例 (50% ~ 200%) 与联动锁定
      customZoomX: savedSettings.customZoomX || savedSettings.customZoom || 100,
      customZoomY: savedSettings.customZoomY || savedSettings.customZoom || 100,
      zoomRatioLocked: savedSettings.zoomRatioLocked !== undefined ? savedSettings.zoomRatioLocked : true,
      // 锁定窗口滚动：默认开启，防止滚轮调整队伍或选项时带动外层整个 UI 晃动
      lockScroll: savedSettings.lockScroll !== undefined ? savedSettings.lockScroll : true,
      // 大破出击与远征警报声音/提醒开关
      alertSoundEnabled: savedSettings.alertSoundEnabled !== undefined ? savedSettings.alertSoundEnabled : alertSoundEnabled,
      // 降级模态弹窗状态
      showSettings: false,
      // 运行时容器尺寸
      containerWidth: 800,
      containerHeight: 480,
      reloadKey: 0,
      pluginDir: path.resolve(__dirname, '..', '..'),
    };

    this.viewportRef = React.createRef();
    this.iframeRef = React.createRef();
    this.resizeObserver = null;
    this.busChannel = null;
  }

  componentDidMount() {
    this.setupResizeObserver();
    this.setupBroadcastListener();
    window.addEventListener('storage', this.handleStorageEvent);
  }

  componentWillUnmount() {
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    if (this.busChannel) {
      try { this.busChannel.close(); } catch (_) {}
      this.busChannel = null;
    }
    window.removeEventListener('storage', this.handleStorageEvent);
  }

  setupBroadcastListener() {
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        this.busChannel = new BroadcastChannel('kc3-poi-message-bus');
        this.busChannel.onmessage = (event) => {
          const data = event.data;
          if (!data || typeof data !== 'object') return;
          if (data.type === 'KC3_SETTINGS_CHANGED' && data.settings) {
            this.setState(data.settings);
          } else if (data.type === 'KC3_ACTION') {
            if (data.action === 'syncData') {
              harAdapter.syncCurrentPoiGameState();
            } else if (data.action === 'reloadPanel') {
              this.handleReloadIframe();
            }
          }
        };
      } catch (e) {
        console.warn('[MainPanel] Failed to init BroadcastChannel:', e);
      }
    }
  }

  handleStorageEvent = (e) => {
    if (e.key === 'kc3_poi_plugin_settings') {
      try {
        const newSettings = JSON.parse(e.newValue);
        this.setState(newSettings);
      } catch (_) {}
    }
  };

  setupResizeObserver() {
    if (typeof ResizeObserver === 'undefined') return;

    this.resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          if (
            Math.abs(width - this.state.containerWidth) > 2 ||
            Math.abs(height - this.state.containerHeight) > 2
          ) {
            this.setState({
              containerWidth: Math.floor(width),
              containerHeight: Math.floor(height),
            });
          }
        }
      }
    });

    if (this.viewportRef.current) {
      this.resizeObserver.observe(this.viewportRef.current);
    }
  }

  updateSetting = (partial) => {
    this.setState(partial, () => {
      const {
        theme,
        zoomMode,
        autoFitMode,
        orientationLock,
        customZoomX,
        customZoomY,
        zoomRatioLocked,
        lockScroll,
        alertSoundEnabled,
      } = this.state;

      localStorage.setItem('kc3_preferred_theme', theme);
      localStorage.setItem(
        'kc3_poi_plugin_settings',
        JSON.stringify({
          theme,
          zoomMode,
          autoFitMode,
          orientationLock,
          customZoomX,
          customZoomY,
          zoomRatioLocked,
          lockScroll,
          alertSoundEnabled,
        })
      );

      // 同步更新 KC3 内部 config 的 alert 开关
      if (partial.alertSoundEnabled !== undefined) {
        try {
          const cfg = JSON.parse(localStorage.getItem('config') || '{}');
          cfg.alert_taiha = !!partial.alertSoundEnabled;
          cfg.alert_taiha_sound = !!partial.alertSoundEnabled;
          localStorage.setItem('config', JSON.stringify(cfg));
          window.dispatchEvent(new StorageEvent('storage', {
            key: 'config',
            newValue: JSON.stringify(cfg),
          }));
        } catch (_) {}
      }

      // 同步通知可能打开的独立设置窗口
      if (this.busChannel) {
        try {
          this.busChannel.postMessage({
            type: 'KC3_SETTINGS_CHANGED',
            settings: this.state,
          });
        } catch (_) {}
      }
    });
  };

  handleIframeLoad = () => {
    setTimeout(() => {
      harAdapter.syncCurrentPoiGameState();
    }, 300);
  };

  handleReloadIframe = () => {
    this.setState((prev) => ({ reloadKey: prev.reloadKey + 1 }), () => {
      setTimeout(() => {
        harAdapter.syncCurrentPoiGameState();
      }, 500);
    });
  };

  handleOpenStrategyRoom = (tabId = '') => {
    windowManager.openStrategyRoom(tabId);
  };

  handleOpenSettings = () => {
    // 优先弹出独立操作系统窗口（彻底不受插件容器尺寸限制）
    const win = windowManager.openSettingsWindow();
    if (!win && typeof window !== 'undefined' && !window.open) {
      // 容错降级展示
      this.setState({ showSettings: true });
    }
  };

  computeViewportMetrics() {
    const {
      theme,
      zoomMode,
      autoFitMode,
      orientationLock,
      customZoomX,
      customZoomY,
      containerWidth,
      containerHeight,
    } = this.state;

    const themeSpec = THEME_BASE_DIMENSIONS[theme] || THEME_BASE_DIMENSIONS.natsuiro;

    // 1. 确定排版方向（自动感应或强制锁定）
    let layout = orientationLock;
    if (layout === 'auto') {
      const aspect = containerWidth / Math.max(containerHeight, 1);
      layout = aspect >= 1.25 ? 'horizontal' : 'vertical';
    }

    const baseDim = themeSpec[layout] || themeSpec.horizontal;
    let scaleX = 1.0;
    let scaleY = 1.0;

    // 2. 计算缩放比（自适应模式保持等比，自定义模式支持宽高独立拉伸）
    if (zoomMode === 'auto') {
      const scaleW = containerWidth / baseDim.w;
      const scaleH = containerHeight / baseDim.h;
      const autoScale = autoFitMode === 'contain' ? Math.min(scaleW, scaleH) : scaleW;
      scaleX = Math.max(0.4, Math.min(2.5, autoScale));
      scaleY = scaleX;
    } else {
      scaleX = (customZoomX || 100) / 100;
      scaleY = (customZoomY || 100) / 100;
    }

    return {
      layout,
      baseWidth: baseDim.w,
      baseHeight: baseDim.h,
      scaleX,
      scaleY,
      scaledWidth: Math.floor(baseDim.w * scaleX),
      scaledHeight: Math.floor(baseDim.h * scaleY),
      displayPercentX: Math.round(scaleX * 100),
      displayPercentY: Math.round(scaleY * 100),
    };
  }

  render() {
    const {
      theme,
      zoomMode,
      autoFitMode,
      orientationLock,
      customZoomX,
      customZoomY,
      zoomRatioLocked,
      lockScroll,
      alertSoundEnabled,
      showSettings,
      reloadKey,
      pluginDir,
    } = this.state;

    const metrics = this.computeViewportMetrics();

    const themeHtmlPath = path.join(
      pluginDir,
      'kc3',
      'pages',
      'devtools',
      'themes',
      theme,
      `${path.basename(theme)}.html`
    );
    const iframeSrc = url.pathToFileURL(themeHtmlPath).href;

    const bgMap = {
      natsuiro: '#171923',
      murasaki: '#1e1b2e',
      moonlight: '#111418',
      plain: '#171923',
    };
    const currentThemeBg = bgMap[theme] || '#171923';

    const iconBtnStyle = {
      padding: '4px 9px',
      fontSize: '12px',
      borderRadius: '4px',
      border: '1px solid #4a5568',
      background: '#2d3748',
      color: '#edf2f7',
      cursor: 'pointer',
      display: 'inline-flex',
      alignItems: 'center',
      gap: '5px',
      transition: 'all 0.15s ease-in-out',
      outline: 'none',
      flexShrink: 0,
      whiteSpace: 'nowrap',
    };

    const primaryIconBtnStyle = {
      ...iconBtnStyle,
      background: '#2b6cb0',
      borderColor: '#3182ce',
      fontWeight: 'bold',
    };

    return (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        width: '100%',
        overflow: 'hidden',
        background: currentThemeBg,
        color: '#e2e8f0',
        fontFamily: 'sans-serif',
      }}>
        {/* 单行高聚合控制栏：彻底删除悬浮窗按钮，战略室直达并入第一行，大幅减少高度占用 */}
        <div style={{
          padding: '6px 12px',
          background: '#1d212c',
          borderBottom: '1px solid #2d3748',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          zIndex: 10,
          flexShrink: 0,
          minHeight: '38px',
        }}>
          {/* 左侧：品牌状态、打开战略室主入口、与并入第一行的战略室直达标签 */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            flex: 1,
            minWidth: 0,
            overflowX: 'auto',
            scrollbarWidth: 'none',
          }}>
            <span
              style={{
                width: '8px',
                height: '8px',
                borderRadius: '50%',
                background: '#48bb78',
                boxShadow: '0 0 6px rgba(72, 187, 120, 0.8)',
                display: 'inline-block',
                flexShrink: 0,
              }}
              title="KCSAPI 数据链路就绪"
            />
            <span style={{ fontWeight: 'bold', fontSize: '13px', color: '#63b3ed', letterSpacing: '0.5px', flexShrink: 0, marginRight: '2px' }}>
              KC3改改
            </span>

            {/* 打开战略室 */}
            <button
              style={primaryIconBtnStyle}
              onClick={() => this.handleOpenStrategyRoom()}
              title="在独立窗口中打开 KC3 战略室"
            >
              <IconCompass style={{ width: 14, height: 14 }} />
              <span>战略室</span>
            </button>

            {/* 视觉分割线 */}
            <div style={{ width: '1px', height: '16px', background: '#374151', margin: '0 4px', flexShrink: 0 }} />

            {/* 战略室直达便携标签列表（已上移至第一行） */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              overflowX: 'auto',
              scrollbarWidth: 'none',
              flexWrap: 'nowrap',
            }}>
              {STRATEGY_TABS.map((tab) => (
                <button
                  key={tab.id}
                  style={{
                    padding: '3px 7px',
                    fontSize: '12px',
                    borderRadius: '4px',
                    border: '1px solid rgba(255, 255, 255, 0.06)',
                    background: 'rgba(255, 255, 255, 0.03)',
                    color: '#a0aec0',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                    transition: 'all 0.15s ease',
                  }}
                  onMouseOver={(e) => {
                    e.currentTarget.style.color = '#63b3ed';
                    e.currentTarget.style.background = 'rgba(99, 179, 237, 0.12)';
                    e.currentTarget.style.borderColor = 'rgba(99, 179, 237, 0.3)';
                  }}
                  onMouseOut={(e) => {
                    e.currentTarget.style.color = '#a0aec0';
                    e.currentTarget.style.background = 'rgba(255, 255, 255, 0.03)';
                    e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.06)';
                  }}
                  onClick={() => this.handleOpenStrategyRoom(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* 右侧：状态指示与独立设置窗口按钮 */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
            {/* 缩放/自适应状态胶囊 */}
            <span
              style={{
                fontSize: '11px',
                padding: '3px 8px',
                borderRadius: '12px',
                background: '#2d3748',
                color: '#a0aec0',
                border: '1px solid #4a5568',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                flexShrink: 0,
              }}
              title={`当前排版: ${metrics.layout === 'horizontal' ? '横版网格' : '竖版紧凑'}，宽缩放: ${metrics.displayPercentX}%，高缩放: ${metrics.displayPercentY}%`}
            >
              <IconFitScreen style={{ width: 11, height: 11, color: '#63b3ed' }} />
              <span>
                {zoomMode === 'auto'
                  ? `自适应 ${metrics.displayPercentX}%`
                  : metrics.displayPercentX === metrics.displayPercentY
                    ? `缩放 ${metrics.displayPercentX}%`
                    : `宽${metrics.displayPercentX}% 高${metrics.displayPercentY}%`}
              </span>
            </span>

            {/* 独立设置窗口按钮 */}
            <button
              style={{
                ...iconBtnStyle,
                background: '#2d3748',
                borderColor: '#4a5568',
                flexShrink: 0,
              }}
              onClick={this.handleOpenSettings}
              title="打开设置"
            >
              <IconSettings style={{ width: 14, height: 14 }} />
              <span>设置</span>
            </button>
          </div>
        </div>

        {/* 主画布视口区：彻底防止向上溢出，支持锁定窗口滚动 (lockScroll) */}
        <div
          ref={this.viewportRef}
          onWheel={(e) => {
            if (this.state.lockScroll) {
              // 锁定窗口滚动开启时拦截外层滚轮冒泡，防止页面上下晃动
              e.stopPropagation();
            }
          }}
          style={{
            flex: 1,
            width: '100%',
            height: '100%',
            overflow: lockScroll ? 'hidden' : 'auto',
            position: 'relative',
            background: currentThemeBg,
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'center',
            paddingTop: '0px',
          }}
        >
          {/* 缩放物理占位盒：外层确切包裹缩放后尺寸，内层绝对定位 top:0 left:0 */}
          <div
            style={{
              width: `${metrics.scaledWidth}px`,
              height: `${metrics.scaledHeight}px`,
              position: 'relative',
              flexShrink: 0,
              marginTop: '0px',
            }}
          >
            <iframe
              ref={this.iframeRef}
              key={`${theme}_${reloadKey}`}
              src={iframeSrc}
              title="KC3 DevTools Panel"
              onLoad={this.handleIframeLoad}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: `${metrics.baseWidth}px`,
                height: `${metrics.baseHeight}px`,
                transform: `scale(${metrics.scaleX}, ${metrics.scaleY})`,
                transformOrigin: 'top left',
                border: 'none',
                display: 'block',
              }}
            />
          </div>
        </div>

        {/* 降级暗色设置面板弹窗（支持多分类导航与一键独立小窗） */}
        <SettingsModal
          isOpen={showSettings}
          onClose={() => this.setState({ showSettings: false })}
          onPopoutWindow={() => {
            this.setState({ showSettings: false });
            this.handleOpenSettings();
          }}
          theme={theme}
          zoomMode={zoomMode}
          autoFitMode={autoFitMode}
          orientationLock={orientationLock}
          customZoomX={customZoomX}
          customZoomY={customZoomY}
          zoomRatioLocked={zoomRatioLocked}
          lockScroll={lockScroll}
          alertSoundEnabled={alertSoundEnabled}
          onUpdateSetting={this.updateSetting}
          onSyncData={() => harAdapter.syncCurrentPoiGameState()}
          onReloadPanel={this.handleReloadIframe}
          themesList={THEMES}
        />
      </div>
    );
  }
}
