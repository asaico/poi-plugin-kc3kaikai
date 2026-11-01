/**
 * chrome-shim.js
 * 
 * KC3改 (KC3Kai) Chrome Extension API 兼容垫片层
 * 为 Electron / poi 环境提供标准的 window.chrome 扩展 API 模拟
 */
(function() {
  'use strict';

  if (typeof window === 'undefined') return;

  // 如果已经完整注入过，直接返回
  if (window.chrome && window.chrome.__isKC3Shim) return;

  console.info('[KC3Shim] Initializing Chrome Extension API Polyfill for poi/Electron...');

  // 跨窗口广播通道（用于 DevTools 面板、战略室、poi 宿主主窗口之间的实时通信）
  const busChannel = typeof BroadcastChannel !== 'undefined'
    ? new BroadcastChannel('kc3-poi-message-bus')
    : null;

  // 本地消息监听器集合
  const runtimeMessageListeners = new Set();
  const networkRequestListeners = new Set();
  const notificationClickListeners = new Set();
  const notificationCloseListeners = new Set();
  const storageChangeListeners = new Set();

  // HAR 去重集合，严格保证每个网络请求包在当前窗口中只触发一次监听回调
  const processedHarIds = new Set();
  const MAX_PROCESSED_HAR_IDS = 1000;

  function isDuplicateHar(har) {
    if (!har) return true;
    const id = har.id || har.harId || (har.request ? `${har.request.url}_${har.time || ''}_${har.request.postData ? har.request.postData.text : ''}` : null);
    if (!id) return false;
    if (processedHarIds.has(id)) {
      return true;
    }
    processedHarIds.add(id);
    if (processedHarIds.size > MAX_PROCESSED_HAR_IDS) {
      const oldest = processedHarIds.values().next().value;
      processedHarIds.delete(oldest);
    }
    return false;
  }

  function handleIncomingMessage(data, originSource) {
    if (!data || typeof data !== 'object') return;

    if (data.type === 'KC3_RUNTIME_MESSAGE') {
      const { message, sender } = data;
      runtimeMessageListeners.forEach((fn) => {
        try {
          fn(message, sender || { id: 'poi-plugin-kc3', tab: { id: 1 } }, function(res) {
            if (data.responseId) {
              const resp = {
                type: 'KC3_RUNTIME_RESPONSE',
                responseId: data.responseId,
                response: res,
              };
              if (busChannel) busChannel.postMessage(resp);
              if (originSource && originSource.postMessage) {
                try { originSource.postMessage(resp, '*'); } catch (_) {}
              }
            }
          });
        } catch (e) {
          console.error('[KC3Shim] Error in runtime listener:', e);
        }
      });
    } else if (data.type === 'KC3_NETWORK_HAR') {
      const rawHar = data.harData || data.har;
      if (!rawHar) return;
      if (isDuplicateHar(rawHar)) return;

      // 重构完整的 HAR 对象，附加 getContent 方法
      const fullHar = Object.assign({}, rawHar, {
        getContent: function(callback) {
          const text = (rawHar.response && rawHar.response.content && typeof rawHar.response.content.text === 'string')
            ? rawHar.response.content.text
            : '';
          if (typeof callback === 'function') {
            callback(text, 'utf-8');
          }
        }
      });

      networkRequestListeners.forEach((fn) => {
        try {
          fn(fullHar);
        } catch (e) {
          console.error('[KC3Shim] Error in network listener:', e);
        }
      });
    }
  }

  // 1. 跨窗口广播通道（同源）
  if (busChannel) {
    busChannel.onmessage = function(event) {
      handleIncomingMessage(event.data);
    };
  }

  // 2. window.postMessage 跨域与 iframe 穿透通道
  window.addEventListener('message', function(event) {
    handleIncomingMessage(event.data, event.source);
  });

  // 计算插件根目录路径
  function getPluginBasePath() {
    if (typeof window.__KC3_BASE_PATH === 'string') {
      return window.__KC3_BASE_PATH;
    }
    // 自动通过当前页面 URL 推断
    const loc = window.location.href;
    const match = loc.match(/(.*\/kc3\/)/);
    if (match) {
      return match[1];
    }
    return '';
  }

  const manifest = {
    manifest_version: 2,
    name: 'KC3改 Development (poi)',
    short_name: 'KC3改',
    description: 'Kantai Collection Game Viewer and Helper - poi Plugin Port',
    version: '35.8.2',
    devtools_page: 'pages/devtools/init.html',
    options_page: 'pages/settings/settings.html',
    icons: {
      16: 'assets/img/logo/16.png',
      48: 'assets/img/logo/48.png',
      128: 'assets/img/logo/128.png',
    },
  };

  const chromeShim = {
    __isKC3Shim: true,

    // ==========================================
    // 1. chrome.runtime
    // ==========================================
    runtime: {
      id: 'poi-plugin-kc3',
      lastError: null,

      getManifest: function() {
        return manifest;
      },

      getURL: function(path) {
        path = path || '';
        if (path && (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('file://'))) {
          return path;
        }
        const cleanPath = path.startsWith('/') ? path.substring(1) : path;
        const base = getPluginBasePath();
        return base ? (base + cleanPath) : cleanPath;
      },

      getPlatformInfo: function(callback) {
        let os = 'mac';
        if (typeof process !== 'undefined' && process.platform) {
          os = process.platform === 'darwin' ? 'mac' : (process.platform === 'win32' ? 'win' : 'linux');
        } else if (navigator.userAgent.indexOf('Win') !== -1) {
          os = 'win';
        } else if (navigator.userAgent.indexOf('Linux') !== -1) {
          os = 'linux';
        }
        if (typeof callback === 'function') callback({ os: os });
      },

      sendMessage: function(message, callback) {
        const sender = { id: 'poi-plugin-kc3', tab: { id: 1 } };
        let handled = false;

        // 本地分发
        runtimeMessageListeners.forEach((fn) => {
          try {
            fn(message, sender, function(response) {
              if (typeof callback === 'function' && !handled) {
                handled = true;
                callback(response);
              }
            });
          } catch (e) {
            console.error('[KC3Shim] Error dispatching sendMessage:', e);
          }
        });

        // 跨窗口广播分发
        if (busChannel) {
          busChannel.postMessage({
            type: 'KC3_RUNTIME_MESSAGE',
            message: message,
            sender: sender,
          });
        }

        // 超时兜底回调
        if (typeof callback === 'function' && !handled) {
          setTimeout(() => {
            if (!handled) {
              handled = true;
              callback({ success: true, fallback: true });
            }
          }, 100);
        }
      },

      onMessage: {
        addListener: function(listener) {
          if (typeof listener === 'function') {
            runtimeMessageListeners.add(listener);
          }
        },
        removeListener: function(listener) {
          runtimeMessageListeners.delete(listener);
        },
        hasListener: function(listener) {
          return runtimeMessageListeners.has(listener);
        },
      },

      reload: function() {
        window.location.reload();
      },

      onUpdateAvailable: {
        addListener: function() {},
        removeListener: function() {},
      },
    },

    // ==========================================
    // 2. chrome.storage
    // ==========================================
    storage: {
      local: {
        QUOTA_BYTES: 5242880,
        get: function(keys, callback) {
          const result = {};
          if (typeof keys === 'string') {
            result[keys] = tryParseJson(localStorage.getItem('kc3_storage_' + keys));
          } else if (Array.isArray(keys)) {
            keys.forEach((k) => {
              result[k] = tryParseJson(localStorage.getItem('kc3_storage_' + k));
            });
          } else if (typeof keys === 'object' && keys !== null) {
            Object.keys(keys).forEach((k) => {
              const val = localStorage.getItem('kc3_storage_' + k);
              result[k] = val !== null ? tryParseJson(val) : keys[k];
            });
          } else {
            // 获取所有
            for (let i = 0; i < localStorage.length; i++) {
              const key = localStorage.key(i);
              if (key && key.startsWith('kc3_storage_')) {
                const pureKey = key.substring(12);
                result[pureKey] = tryParseJson(localStorage.getItem(key));
              }
            }
          }
          if (typeof callback === 'function') setTimeout(() => callback(result), 0);
        },
        set: function(items, callback) {
          if (items && typeof items === 'object') {
            Object.keys(items).forEach((k) => {
              localStorage.setItem('kc3_storage_' + k, JSON.stringify(items[k]));
            });
          }
          if (typeof callback === 'function') setTimeout(() => callback(), 0);
        },
        remove: function(keys, callback) {
          const arr = Array.isArray(keys) ? keys : [keys];
          arr.forEach((k) => localStorage.removeItem('kc3_storage_' + k));
          if (typeof callback === 'function') setTimeout(() => callback(), 0);
        },
        clear: function(callback) {
          const toRemove = [];
          for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key && key.startsWith('kc3_storage_')) toRemove.push(key);
          }
          toRemove.forEach((k) => localStorage.removeItem(k));
          if (typeof callback === 'function') setTimeout(() => callback(), 0);
        },
      },
      sync: {
        QUOTA_BYTES: 102400,
        QUOTA_BYTES_PER_ITEM: 8192,
        get: function(keys, callback) {
          chromeShim.storage.local.get(keys, callback);
        },
        set: function(items, callback) {
          chromeShim.storage.local.set(items, callback);
        },
        remove: function(keys, callback) {
          chromeShim.storage.local.remove(keys, callback);
        },
        clear: function(callback) {
          chromeShim.storage.local.clear(callback);
        },
      },
      onChanged: {
        addListener: function(fn) { storageChangeListeners.add(fn); },
        removeListener: function(fn) { storageChangeListeners.delete(fn); },
        hasListener: function(fn) { return storageChangeListeners.has(fn); },
      },
    },

    // ==========================================
    // 3. chrome.notifications
    // ==========================================
    notifications: {
      create: function(id, options, callback) {
        const notifId = id || ('kc3_notif_' + Date.now());
        if (typeof Notification !== 'undefined') {
          if (Notification.permission === 'granted') {
            showHtml5Notification(notifId, options);
          } else if (Notification.permission !== 'denied') {
            Notification.requestPermission().then((permission) => {
              if (permission === 'granted') showHtml5Notification(notifId, options);
            });
          }
        }
        if (typeof callback === 'function') callback(notifId);
      },
      clear: function(id, callback) {
        if (typeof callback === 'function') callback(true);
      },
      onClicked: {
        addListener: function(fn) { notificationClickListeners.add(fn); },
        removeListener: function(fn) { notificationClickListeners.delete(fn); },
      },
      onClosed: {
        addListener: function(fn) { notificationCloseListeners.add(fn); },
        removeListener: function(fn) { notificationCloseListeners.delete(fn); },
      },
      onButtonClicked: {
        addListener: function() {},
        removeListener: function() {},
      },
    },

    // ==========================================
    // 4. chrome.devtools
    // ==========================================
    devtools: {
      inspectedWindow: {
        tabId: 1,
      },
      network: {
        onRequestFinished: {
          addListener: function(listener) {
            if (typeof listener === 'function') {
              networkRequestListeners.add(listener);
            }
          },
          removeListener: function(listener) {
            networkRequestListeners.delete(listener);
          },
          hasListener: function(listener) {
            return networkRequestListeners.has(listener);
          },
        },
      },
      panels: {
        create: function(title, icon, page, callback) {
          console.debug('[KC3Shim] devtools.panels.create called:', title, page);
          if (typeof callback === 'function') {
            callback({
              onShown: { addListener: function() {} },
              onHidden: { addListener: function() {} },
            });
          }
          return Promise.resolve({
            onShown: { addListener: function() {} },
            onHidden: { addListener: function() {} },
          });
        },
      },
    },

    // ==========================================
    // 5. chrome.tabs
    // ==========================================
    tabs: {
      sendMessage: function(tabId, message, callback) {
        chromeShim.runtime.sendMessage(message, callback);
      },
      get: function(tabId, callback) {
        if (typeof callback === 'function') {
          callback({
            id: tabId || 1,
            windowId: 1,
            active: true,
            url: window.location.href,
          });
        }
      },
      getCurrent: function(callback) {
        chromeShim.tabs.get(1, callback);
      },
      query: function(queryInfo, callback) {
        if (typeof callback === 'function') {
          callback([
            { id: 1, windowId: 1, active: true, url: window.location.href },
          ]);
        }
      },
      update: function(tabId, updateProps, callback) {
        if (typeof callback === 'function') callback({});
      },
      remove: function(tabId, callback) {
        if (typeof callback === 'function') callback();
      },
      create: function(createProps, callback) {
        if (createProps && createProps.url) {
          window.open(createProps.url, '_blank');
        }
        if (typeof callback === 'function') callback({ id: 2 });
      },
      getZoom: function(tabId, callback) {
        if (typeof callback === 'function') callback(1.0);
      },
      captureVisibleTab: function(windowId, options, callback) {
        if (typeof callback === 'function') callback('');
      },
      onRemoved: {
        addListener: function() {},
        removeListener: function() {},
      },
    },

    // ==========================================
    // 6. chrome.windows
    // ==========================================
    windows: {
      getCurrent: function(callback) {
        if (typeof callback === 'function') callback({ id: 1, focused: true });
      },
      update: function(windowId, updateProps, callback) {
        if (typeof callback === 'function') callback({});
      },
    },

    // ==========================================
    // 7. chrome.cookies
    // ==========================================
    cookies: {
      set: function(details, callback) {
        if (typeof callback === 'function') callback(details);
      },
      onChanged: {
        addListener: function() {},
      },
    },

    // ==========================================
    // 8. chrome.downloads
    // ==========================================
    downloads: {
      download: function(options, callback) {
        try {
          const a = document.createElement('a');
          a.href = options.url;
          a.download = options.filename || 'download';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          if (typeof callback === 'function') callback(1);
        } catch (e) {
          console.error('[KC3Shim] Download error:', e);
          if (typeof callback === 'function') callback(null);
        }
      },
      setShelfEnabled: function() {},
      show: function() {},
      onDeterminingFilename: {
        addListener: function() {},
        removeListener: function() {},
        hasListener: function() { return false; },
      },
    },

    // 辅助方法：触发网络 HAR 请求
    __dispatchHar: function(har) {
      if (!har) return;
      if (isDuplicateHar(har)) return;

      // 1. 本地直发给当前 window 注册的所有监听器
      networkRequestListeners.forEach((fn) => {
        try {
          fn(har);
        } catch (e) {
          console.error('[KC3Shim] Error in direct har dispatch:', e);
        }
      });

      // 2. 剥离不可序列化的函数，以便通过 Structured Clone 算法安全传输
      const serializableHar = {
        id: har.id,
        harId: har.harId || har.id,
        serverIPAddress: har.serverIPAddress,
        time: har.time,
        request: har.request,
        response: har.response,
        cache: har.cache,
        timings: har.timings,
      };

      if (busChannel) {
        try {
          busChannel.postMessage({
            type: 'KC3_NETWORK_HAR',
            harData: serializableHar,
          });
        } catch (postErr) {
          console.error('[KC3Shim] Failed to broadcast HAR over busChannel:', postErr);
        }
      }

      // 3. 互斥派发给包含的所有 iframe (优先直接调用同源直接调用，不可用时降级使用 postMessage)
      if (typeof document !== 'undefined') {
        try {
          const iframes = document.querySelectorAll('iframe');
          iframes.forEach((iframe) => {
            try {
              if (iframe.contentWindow) {
                let directDispatched = false;
                if (iframe.contentWindow.chrome && typeof iframe.contentWindow.chrome.__dispatchHar === 'function') {
                  try {
                    iframe.contentWindow.chrome.__dispatchHar(har);
                    directDispatched = true;
                  } catch (_) {}
                }
                if (!directDispatched) {
                  iframe.contentWindow.postMessage({
                    type: 'KC3_NETWORK_HAR',
                    harData: serializableHar,
                  }, '*');
                }
              }
            } catch (_) {}
          });
        } catch (_) {}
      }
    },
  };

  function showHtml5Notification(id, options) {
    try {
      const notif = new Notification(options.title || 'KC3改', {
        body: options.message || '',
        icon: options.iconUrl || '',
      });
      notif.onclick = function() {
        notificationClickListeners.forEach((fn) => fn(id));
      };
      notif.onclose = function() {
        notificationCloseListeners.forEach((fn) => fn(id, true));
      };
    } catch (e) {
      console.warn('[KC3Shim] Could not display HTML5 Notification:', e);
    }
  }

  function tryParseJson(str) {
    if (str === null || str === undefined) return undefined;
    try {
      return JSON.parse(str);
    } catch (e) {
      return str;
    }
  }

  // 安全挂载：绝不覆盖原生 Chrome/Electron 的 window.chrome，优先提供 KC3Shim
  window.KC3Shim = chromeShim;

  if (typeof window.chrome === 'undefined') {
    window.chrome = chromeShim;
  } else if (!window.chrome.__isKC3Shim) {
    // 仅补充缺失字段，严禁破坏宿主已有属性
    try {
      if (!window.chrome.runtime) window.chrome.runtime = chromeShim.runtime;
      if (!window.chrome.devtools) window.chrome.devtools = chromeShim.devtools;
    } catch (_) {}
  }

  console.info('[KC3Shim] window.KC3Shim initialized safely without host pollution.');
})();
