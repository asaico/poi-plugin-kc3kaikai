/**
 * SettingsModal.es
 * 
 * KC3改 独立设置弹窗组件
 * 采用专业多分类导航架构：显示与缩放、出击与提醒、数据与维护、关于与系统
 * 支持一键弹出独立操作系统窗口（突破 POI 插件视口限制）
 * 100% 统一纯 SVG 矢量图标风格，彻底禁用任何 Emoji，所有翻译纯净中文
 */
import React, { Component } from 'react';
import {
  IconSettings,
  IconClose,
  IconFitScreen,
  IconSync,
  IconRefresh,
  IconLock,
  IconBell,
  IconExternal,
  IconCompass,
} from './Icons';

let pluginVersion = '1.0.1';
try {
  const pkg = require('../../package.json');
  if (pkg && pkg.version) pluginVersion = pkg.version;
} catch (_) {}

export class SettingsModal extends Component {
  constructor(props) {
    super(props);
    this.state = {
      activeTab: 'display', // 'display' | 'alerts' | 'data' | 'about'
    };
  }

  render() {
    const {
      isOpen,
      onClose,
      onPopoutWindow,
      theme,
      zoomMode,
      autoFitMode,
      orientationLock,
      customZoomX = 100,
      customZoomY = 100,
      zoomRatioLocked = true,
      lockScroll = true,
      alertSoundEnabled = true,
      onUpdateSetting,
      onSyncData,
      onReloadPanel,
      themesList,
    } = this.props;

    if (!isOpen) return null;

    const { activeTab } = this.state;

    const overlayStyle = {
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(10, 12, 18, 0.75)',
      backdropFilter: 'blur(4px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 9999,
      fontFamily: 'sans-serif',
    };

    const dialogStyle = {
      width: '640px',
      maxWidth: '94vw',
      height: '520px',
      maxHeight: '90vh',
      backgroundColor: '#1a1d26',
      color: '#e2e8f0',
      borderRadius: '8px',
      border: '1px solid #2d3748',
      boxShadow: '0 20px 40px rgba(0, 0, 0, 0.8)',
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden',
    };

    const headerStyle = {
      padding: '10px 16px',
      backgroundColor: '#202430',
      borderBottom: '1px solid #2d3748',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
    };

    const bodyLayoutStyle = {
      flex: 1,
      display: 'flex',
      overflow: 'hidden',
    };

    const sidebarStyle = {
      width: '160px',
      backgroundColor: '#141720',
      borderRight: '1px solid #242936',
      display: 'flex',
      flexDirection: 'column',
      padding: '10px 6px',
      gap: '4px',
      flexShrink: 0,
    };

    const tabBtnStyle = (isActive) => ({
      display: 'flex',
      alignItems: 'center',
      gap: '8px',
      padding: '8px 10px',
      borderRadius: '6px',
      color: isActive ? '#63b3ed' : '#a0aec0',
      backgroundColor: isActive ? 'rgba(43, 108, 176, 0.25)' : 'transparent',
      borderColor: isActive ? 'rgba(99, 179, 237, 0.35)' : 'transparent',
      borderWidth: '1px',
      borderStyle: 'solid',
      cursor: 'pointer',
      fontSize: '12px',
      fontWeight: isActive ? 'bold' : 'normal',
      textAlign: 'left',
      transition: 'all 0.15s ease',
      outline: 'none',
    });

    const contentAreaStyle = {
      flex: 1,
      padding: '16px 20px',
      overflowY: 'auto',
      display: 'flex',
      flexDirection: 'column',
      gap: '14px',
    };

    const sectionTitleStyle = {
      fontSize: '14px',
      fontWeight: 'bold',
      color: '#edf2f7',
      marginBottom: '4px',
      display: 'flex',
      alignItems: 'center',
      gap: '6px',
    };

    const sectionDescStyle = {
      fontSize: '11px',
      color: '#718096',
      marginBottom: '10px',
      borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
      paddingBottom: '6px',
    };

    const cardStyle = {
      backgroundColor: '#1e222e',
      border: '1px solid #2d3748',
      borderRadius: '6px',
      padding: '10px 12px',
      display: 'flex',
      flexDirection: 'column',
      gap: '8px',
    };

    const rowStyle = {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: '10px',
      fontSize: '12px',
    };

    const selectStyle = {
      padding: '4px 8px',
      backgroundColor: '#2d3748',
      color: '#edf2f7',
      border: '1px solid #4a5568',
      borderRadius: '4px',
      fontSize: '12px',
      outline: 'none',
      cursor: 'pointer',
    };

    const btnStyle = {
      padding: '5px 12px',
      backgroundColor: '#2d3748',
      color: '#edf2f7',
      border: '1px solid #4a5568',
      borderRadius: '4px',
      fontSize: '12px',
      cursor: 'pointer',
      display: 'inline-flex',
      alignItems: 'center',
      gap: '6px',
      transition: 'all 0.15s',
    };

    return (
      <div style={overlayStyle} onClick={onClose}>
        <div style={dialogStyle} onClick={(e) => e.stopPropagation()}>
          {/* 标题栏 */}
          <div style={headerStyle}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px', fontWeight: 'bold' }}>
              <IconSettings style={{ width: 16, height: 16, color: '#63b3ed' }} />
              <span>KC3改改 插件配置与选项</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              {/* 弹出独立窗口按钮 */}
              {onPopoutWindow && (
                <button
                  onClick={onPopoutWindow}
                  style={{
                    ...btnStyle,
                    padding: '3px 8px',
                    fontSize: '11px',
                    background: '#2b6cb0',
                    borderColor: '#3182ce',
                    color: '#ffffff',
                  }}
                  title="在独立窗口中打开设置"
                >
                  <IconExternal style={{ width: 12, height: 12 }} />
                  <span>独立小窗</span>
                </button>
              )}
              <button
                onClick={onClose}
                style={{ background: 'transparent', border: 'none', color: '#a0aec0', cursor: 'pointer', padding: 4 }}
                title="关闭"
              >
                <IconClose style={{ width: 16, height: 16 }} />
              </button>
            </div>
          </div>

          {/* 主体布局：左侧分类导航 + 右侧设置内容 */}
          <div style={bodyLayoutStyle}>
            {/* 左侧分类导航条 */}
            <div style={sidebarStyle}>
              <button
                style={tabBtnStyle(activeTab === 'display')}
                onClick={() => this.setState({ activeTab: 'display' })}
              >
                <IconFitScreen style={{ width: 14, height: 14 }} />
                <span>显示与缩放</span>
              </button>

              <button
                style={tabBtnStyle(activeTab === 'alerts')}
                onClick={() => this.setState({ activeTab: 'alerts' })}
              >
                <IconBell style={{ width: 14, height: 14 }} />
                <span>出击与提醒</span>
              </button>

              <button
                style={tabBtnStyle(activeTab === 'data')}
                onClick={() => this.setState({ activeTab: 'data' })}
              >
                <IconSync style={{ width: 14, height: 14 }} />
                <span>数据与维护</span>
              </button>

              <button
                style={tabBtnStyle(activeTab === 'about')}
                onClick={() => this.setState({ activeTab: 'about' })}
              >
                <IconCompass style={{ width: 14, height: 14 }} />
                <span>关于与系统</span>
              </button>
            </div>

            {/* 右侧分类内容区 */}
            <div style={contentAreaStyle}>

              {/* 分类 1: 显示与缩放 */}
              {activeTab === 'display' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div>
                    <div style={sectionTitleStyle}>
                      <IconFitScreen style={{ width: 15, height: 15, color: '#63b3ed' }} />
                      <span>显示模式与自适应缩放</span>
                    </div>
                    <div style={sectionDescStyle}>定制面板主题风格、自适应合成策略、宽高独立缩放及视口防晃动</div>
                  </div>

                  {/* 主题选择 */}
                  <div style={cardStyle}>
                    <div style={rowStyle}>
                      <div>
                        <div style={{ fontWeight: '500' }}>面板主题风格</div>
                        <div style={{ fontSize: '11px', color: '#718096' }}>选择适合当前屏幕与 POI 主题的视觉配色</div>
                      </div>
                      <select
                        value={theme}
                        onChange={(e) => onUpdateSetting({ theme: e.target.value })}
                        style={selectStyle}
                      >
                        {themesList.map((t) => (
                          <option key={t.value} value={t.value}>{t.label}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* 缩放模式 */}
                  <div style={cardStyle}>
                    <div style={rowStyle}>
                      <div>
                        <div style={{ fontWeight: '500' }}>缩放适配模式</div>
                        <div style={{ fontSize: '11px', color: '#718096' }}>自适应随窗口动态计算；自定义支持宽高独立拉伸</div>
                      </div>
                      <div style={{ display: 'flex', gap: '4px' }}>
                        <button
                          style={{
                            ...btnStyle,
                            backgroundColor: zoomMode === 'auto' ? '#2b6cb0' : '#2d3748',
                            borderColor: zoomMode === 'auto' ? '#3182ce' : '#4a5568',
                            padding: '4px 8px',
                          }}
                          onClick={() => onUpdateSetting({ zoomMode: 'auto' })}
                        >
                          窗口自适应
                        </button>
                        <button
                          style={{
                            ...btnStyle,
                            backgroundColor: zoomMode === 'custom' ? '#2b6cb0' : '#2d3748',
                            borderColor: zoomMode === 'custom' ? '#3182ce' : '#4a5568',
                            padding: '4px 8px',
                          }}
                          onClick={() => onUpdateSetting({ zoomMode: 'custom' })}
                        >
                          自定义缩放
                        </button>
                      </div>
                    </div>

                    {/* 自适应策略选项 */}
                    {zoomMode === 'auto' && (
                      <div style={{ ...rowStyle, paddingTop: '6px', borderTop: '1px dashed rgba(255,255,255,0.06)' }}>
                        <span style={{ color: '#a0aec0' }}>自适应适配合成规则</span>
                        <select
                          value={autoFitMode}
                          onChange={(e) => onUpdateSetting({ autoFitMode: e.target.value })}
                          style={selectStyle}
                        >
                          <option value="contain">完整包含</option>
                          <option value="width">铺满宽度</option>
                        </select>
                      </div>
                    )}

                    {/* 自定义比例滑块 */}
                    {zoomMode === 'custom' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', paddingTop: '6px', borderTop: '1px dashed rgba(255,255,255,0.06)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <span style={{ color: '#a0aec0', fontSize: '11px' }}>等比联动控制</span>
                          <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '11px', color: '#cbd5e0' }}>
                            <input
                              type="checkbox"
                              checked={zoomRatioLocked}
                              onChange={(e) => onUpdateSetting({ zoomRatioLocked: e.target.checked })}
                            />
                            <span>锁定宽高比</span>
                          </label>
                        </div>

                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#a0aec0' }}>
                            <span>宽度缩放比例</span>
                            <span style={{ color: '#63b3ed', fontWeight: 'bold' }}>{customZoomX}%</span>
                          </div>
                          <input
                            type="range"
                            min="50"
                            max="200"
                            step="5"
                            value={customZoomX}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              if (zoomRatioLocked) {
                                onUpdateSetting({ customZoomX: val, customZoomY: val });
                              } else {
                                onUpdateSetting({ customZoomX: val });
                              }
                            }}
                            style={{ width: '100%', cursor: 'pointer' }}
                          />
                        </div>

                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#a0aec0' }}>
                            <span>高度缩放比例</span>
                            <span style={{ color: '#63b3ed', fontWeight: 'bold' }}>{customZoomY}%</span>
                          </div>
                          <input
                            type="range"
                            min="50"
                            max="200"
                            step="5"
                            value={customZoomY}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              if (zoomRatioLocked) {
                                onUpdateSetting({ customZoomX: val, customZoomY: val });
                              } else {
                                onUpdateSetting({ customZoomY: val });
                              }
                            }}
                            style={{ width: '100%', cursor: 'pointer' }}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* 布局排版方向 */}
                  <div style={cardStyle}>
                    <div style={rowStyle}>
                      <div>
                        <div style={{ fontWeight: '500' }}>布局排版方向</div>
                        <div style={{ fontSize: '11px', color: '#718096' }}>自动感应在宽屏切横版、窄屏自动切竖版紧凑排列</div>
                      </div>
                      <select
                        value={orientationLock}
                        onChange={(e) => onUpdateSetting({ orientationLock: e.target.value })}
                        style={selectStyle}
                      >
                        <option value="auto">自动感应</option>
                        <option value="horizontal">强制横版</option>
                        <option value="vertical">强制竖版</option>
                      </select>
                    </div>
                  </div>

                  {/* 锁定窗口滚动 */}
                  <div style={cardStyle}>
                    <div style={rowStyle}>
                      <div>
                        <div style={{ fontWeight: '500', display: 'flex', alignItems: 'center', gap: '5px' }}>
                          <IconLock style={{ width: 13, height: 13, color: '#63b3ed' }} />
                          <span>锁定窗口滚动</span>
                        </div>
                        <div style={{ fontSize: '11px', color: '#718096' }}>阻止滚轮拖动或晃动整个主视口，滚轮仅在内层生效</div>
                      </div>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={lockScroll}
                          onChange={(e) => onUpdateSetting({ lockScroll: e.target.checked })}
                        />
                        <span style={{ color: lockScroll ? '#68d391' : '#a0aec0', fontWeight: 'bold' }}>
                          {lockScroll ? '已开启' : '未开启'}
                        </span>
                      </label>
                    </div>
                  </div>
                </div>
              )}

              {/* 分类 2: 出击与提醒 */}
              {activeTab === 'alerts' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div>
                    <div style={sectionTitleStyle}>
                      <IconBell style={{ width: 15, height: 15, color: '#f6ad55' }} />
                      <span>出击安全与提醒通知</span>
                    </div>
                    <div style={sectionDescStyle}>管理舰队大破出击警报声音及远征返港到达提醒</div>
                  </div>

                  <div style={cardStyle}>
                    <div style={rowStyle}>
                      <div>
                        <div style={{ fontWeight: '500' }}>出击大破警报声音</div>
                        <div style={{ fontSize: '11px', color: '#718096' }}>出击时若舰队存在大破舰娘播放警报声音</div>
                      </div>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={alertSoundEnabled}
                          onChange={(e) => onUpdateSetting({ alertSoundEnabled: e.target.checked })}
                        />
                        <span style={{ color: alertSoundEnabled ? '#68d391' : '#a0aec0', fontWeight: 'bold' }}>
                          {alertSoundEnabled ? '已开启' : '已关闭'}
                        </span>
                      </label>
                    </div>
                  </div>
                </div>
              )}

              {/* 分类 3: 数据与维护 */}
              {activeTab === 'data' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div>
                    <div style={sectionTitleStyle}>
                      <IconSync style={{ width: 15, height: 15, color: '#68d391' }} />
                      <span>数据同步与面板维护</span>
                    </div>
                    <div style={sectionDescStyle}>主动从 POI Redux Store 补全母港数据或重载内嵌监控面板</div>
                  </div>

                  <div style={cardStyle}>
                    <div style={rowStyle}>
                      <div>
                        <div style={{ fontWeight: '500' }}>立即同步母港数据</div>
                        <div style={{ fontSize: '11px', color: '#718096' }}>游戏已先启动时，一键从 POI 全局 Redux Store 逆向补全母港及8项资材</div>
                      </div>
                      <button
                        style={btnStyle}
                        onClick={onSyncData}
                        title="从 POI Redux Store 逆向全量补齐母港数据"
                      >
                        <IconSync style={{ width: 13, height: 13, color: '#68d391' }} />
                        <span>立即同步</span>
                      </button>
                    </div>
                  </div>

                  <div style={cardStyle}>
                    <div style={rowStyle}>
                      <div>
                        <div style={{ fontWeight: '500' }}>重新加载监控面板</div>
                        <div style={{ fontSize: '11px', color: '#718096' }}>一键重新载入内嵌监控面板视图</div>
                      </div>
                      <button
                        style={btnStyle}
                        onClick={onReloadPanel}
                        title="重新加载内嵌监控面板"
                      >
                        <IconRefresh style={{ width: 13, height: 13, color: '#63b3ed' }} />
                        <span>重新载入</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* 分类 4: 关于与系统 */}
              {activeTab === 'about' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div>
                    <div style={sectionTitleStyle}>
                      <IconCompass style={{ width: 15, height: 15, color: '#63b3ed' }} />
                      <span>关于与运行状态</span>
                    </div>
                    <div style={sectionDescStyle}>KC3改改 POI 深度移植版系统信息与运行状态</div>
                  </div>

                  <div style={cardStyle}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <div style={rowStyle}>
                        <span style={{ color: '#a0aec0' }}>插件名称</span>
                        <span style={{ fontWeight: 'bold', color: '#63b3ed' }}>{`KC3改改 (${pluginVersion})`}</span>
                      </div>
                      <div style={rowStyle}>
                        <span style={{ color: '#a0aec0' }}>KC3Kai 核心版本</span>
                        <span>35.8.2</span>
                      </div>
                      <div style={rowStyle}>
                        <span style={{ color: '#a0aec0' }}>KCSAPI 网络链路</span>
                        <span style={{ color: '#68d391', fontWeight: '500' }}>● 自动转接</span>
                      </div>
                      <div style={rowStyle}>
                        <span style={{ color: '#a0aec0' }}>插件作者</span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <a
                            href="https://github.com/KC3Kai/KC3Kai"
                            onClick={(e) => {
                              e.preventDefault();
                              try { require('electron').shell.openExternal('https://github.com/KC3Kai/KC3Kai'); } catch (_) { window.open('https://github.com/KC3Kai/KC3Kai'); }
                            }}
                            style={{ color: '#63b3ed', textDecoration: 'none', cursor: 'pointer' }}
                            title="KC3改 官方 GitHub 仓库"
                          >
                            KC3改原作者
                          </a>
                          <span style={{ color: '#4a5568' }}>/</span>
                          <a
                            href="https://github.com/asaico"
                            onClick={(e) => {
                              e.preventDefault();
                              try { require('electron').shell.openExternal('https://github.com/asaico'); } catch (_) { window.open('https://github.com/asaico'); }
                            }}
                            style={{ color: '#68d391', textDecoration: 'none', cursor: 'pointer' }}
                            title="泉浅漪 GitHub 主页"
                          >
                            泉浅漪
                          </a>
                        </div>
                      </div>
                      <div style={rowStyle}>
                        <span style={{ color: '#a0aec0' }}>开源主页</span>
                        <a
                          href="https://github.com/asaico/poi-plugin-kc3kaikai"
                          onClick={(e) => {
                            e.preventDefault();
                            try { require('electron').shell.openExternal('https://github.com/asaico/poi-plugin-kc3kaikai'); } catch (_) { window.open('https://github.com/asaico/poi-plugin-kc3kaikai'); }
                          }}
                          style={{ color: '#63b3ed', textDecoration: 'none', cursor: 'pointer' }}
                          title="KC3改改 GitHub 开源仓库"
                        >
                          GitHub 仓库
                        </a>
                      </div>
                    </div>
                  </div>
                </div>
              )}

            </div>
          </div>

          {/* 底部按钮栏 */}
          <div style={{ padding: '8px 16px', backgroundColor: '#171923', borderTop: '1px solid #2d3748', display: 'flex', justifyContent: 'flex-end' }}>
            <button
              onClick={onClose}
              style={{
                ...btnStyle,
                backgroundColor: '#2b6cb0',
                borderColor: '#3182ce',
                fontWeight: 'bold',
                padding: '5px 16px',
              }}
            >
              完成并保存
            </button>
          </div>
        </div>
      </div>
    );
  }
}
