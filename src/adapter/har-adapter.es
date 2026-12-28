/**
 * har-adapter.es
 * 
 * 将 poi 的网络事件 (game.response / game.request) 转换为 KC3 改所需的 HAR 1.2 规范对象
 * 并分发至 KC3Network 监听器
 */
import { windowManager } from '../services/window-manager.es';

const KCS_NAME_INITIALS = 'yksmotlrsbtpbhpskish';

class HarAdapter {
  constructor() {
    this.serverHost = '203.104.209.7';
    this.boundGameResponse = this.onGameResponse.bind(this);
    this.boundGameRequest = this.onGameRequest.bind(this);
    this.boundPanelReady = this.onPanelReady.bind(this);
    this.lastRequests = new Map(); // path -> request info
    this.hasSyncedInitialState = false;
    this.seq = 0;
  }

  start() {
    console.info('[HarAdapter] Starting poi network event listener...');
    if (typeof window !== 'undefined') {
      window.removeEventListener('game.request', this.boundGameRequest);
      window.removeEventListener('game.response', this.boundGameResponse);
      window.removeEventListener('message', this.boundPanelReady);

      window.addEventListener('game.request', this.boundGameRequest);
      window.addEventListener('game.response', this.boundGameResponse);
      window.addEventListener('message', this.boundPanelReady);
    }
  }

  stop() {
    console.info('[HarAdapter] Stopping poi network event listener...');
    if (typeof window !== 'undefined') {
      window.removeEventListener('game.request', this.boundGameRequest);
      window.removeEventListener('game.response', this.boundGameResponse);
      window.removeEventListener('message', this.boundPanelReady);
    }
    this.lastRequests.clear();
  }

  onPanelReady(event) {
    if (event && event.data && event.data.type === 'KC3_PANEL_READY') {
      console.info('[HarAdapter] Received KC3_PANEL_READY signal from panel, syncing game state...');
      this.syncCurrentPoiGameState();
    }
  }

  onGameRequest(event) {
    if (!event || !event.detail) return;
    const { method, path, body } = event.detail;
    if (!path) return;

    this.lastRequests.set(path, {
      method: method || 'POST',
      body: body || {},
      time: Date.now(),
    });
  }

  onGameResponse(event) {
    if (!event || !event.detail) return;
    const { method, path, body, postBody } = event.detail;
    if (!path || !path.includes('/kcsapi/')) return;

    try {
      const cachedReq = this.lastRequests.get(path) || {};
      const requestPayload = postBody || cachedReq.body || {};
      this.lastRequests.delete(path);

      const har = this.buildKcsapiHar(path, method || cachedReq.method || 'POST', requestPayload, body);
      this.dispatchHar(har);
    } catch (e) {
      console.error('[HarAdapter] Error converting game.response to HAR:', e, event.detail);
    }
  }

  /**
   * 动态解析当前游戏服务器域名与协议（兼容 POI Redux info.server 与全局变量）
   */
  resolveServerInfo() {
    let rawHost = '';
    let serverId = NaN;

    if (typeof window !== 'undefined') {
      try {
        const server = typeof window.getStore === 'function' ? (window.getStore('info.server') || {}) : {};
        if (typeof server.ip === 'string' && server.ip.trim()) {
          rawHost = server.ip.trim();
        } else if (typeof window._serverIp === 'string' && window._serverIp.trim()) {
          rawHost = window._serverIp.trim();
        }
        serverId = parseInt(server.id || window._serverId, 10);
      } catch (_) {}
    }

    if (rawHost) {
      try {
        if (/^https?:\/\//i.test(rawHost)) {
          rawHost = new URL(rawHost).hostname;
        } else {
          rawHost = rawHost.split('/')[0].trim();
        }
      } catch (_) {
        rawHost = rawHost.replace(/^https?:\/\//i, '').split('/')[0].trim();
      }
    }

    let host = this.serverHost;
    if (rawHost && rawHost !== '203.104.209.7') {
      host = rawHost;
    } else if (serverId >= 1 && serverId <= KCS_NAME_INITIALS.length) {
      host = `w${String(serverId).padStart(2, '0')}${KCS_NAME_INITIALS.charAt(serverId - 1)}.kancolle-server.com`;
    }

    if (host && host !== '203.104.209.7') {
      this.serverHost = host;
    }

    const protocol = /\.kancolle-server\.com$/i.test(host) ? 'https:' : 'http:';
    return { host, protocol };
  }

  /**
   * 构建标准的 KCSAPI HAR 结构
   */
  buildKcsapiHar(path, method, postBody, responseBody) {
    // 构造 postData.params（遵循 HAR 1.2 与 Chrome DevTools 行为，键值保持 URL 编码以兼容 KC3 的 split("%2C")）
    const params = [];
    const searchParams = new URLSearchParams();

    const appendParam = (k, v) => {
      const strKey = String(k);
      const strVal = v !== undefined && v !== null ? String(v) : '';
      params.push({
        name: encodeURIComponent(strKey),
        value: encodeURIComponent(strVal),
      });
      searchParams.append(strKey, strVal);
    };

    if (typeof postBody === 'string' && postBody.length > 0) {
      const parsed = new URLSearchParams(postBody);
      for (const [key, val] of parsed.entries()) {
        appendParam(key, val);
      }
    } else if (postBody && typeof postBody === 'object') {
      for (const [key, val] of Object.entries(postBody)) {
        if (Array.isArray(val)) {
          val.forEach((item) => appendParam(key, item));
        } else {
          appendParam(key, val);
        }
      }
    }

    const postDataText = searchParams.toString();
    const { host: serverHost, protocol } = this.resolveServerInfo();
    const cleanPath = path.startsWith('/') ? path : '/' + path;
    const fullUrl = `${protocol}//${serverHost}${cleanPath}`;

    // 关键：poi 的 responseBody 通常已经解包为 api_data；
    // KC3Kai 的 Request.js 和 Kcsapi.js 严格要求结构必须为：
    // svdata={"api_result": 1, "api_result_msg": "成功", "api_data": { ... }}
    let wrappedResponse = responseBody;
    if (responseBody && typeof responseBody === 'object') {
      if (responseBody.api_result === undefined) {
        wrappedResponse = {
          api_result: 1,
          api_result_msg: '成功',
          api_data: responseBody,
        };
      }
    } else {
      wrappedResponse = {
        api_result: 1,
        api_result_msg: '成功',
        api_data: responseBody || {},
      };
    }

    const rawResponseText = 'svdata=' + JSON.stringify(wrappedResponse);

    const packetId = `har_${Date.now()}_${++this.seq}_${Math.random().toString(36).substring(2, 8)}`;
    const har = {
      id: packetId,
      harId: packetId,
      serverIPAddress: serverHost,
      time: 50,
      request: {
        method: method || 'POST',
        url: fullUrl,
        httpVersion: 'HTTP/1.1',
        headers: [
          { name: 'Host', value: serverHost },
          { name: 'Content-Type', value: 'application/x-www-form-urlencoded' },
          { name: 'User-Agent', value: (typeof navigator !== 'undefined' && navigator.userAgent) ? navigator.userAgent : 'poi' },
        ],
        queryString: [],
        cookies: [],
        headersSize: -1,
        bodySize: postDataText.length,
        postData: {
          mimeType: 'application/x-www-form-urlencoded',
          text: postDataText,
          params: params,
        },
      },
      response: {
        status: 200,
        statusText: 'OK',
        httpVersion: 'HTTP/1.1',
        headers: [
          { name: 'Date', value: new Date().toUTCString() },
          { name: 'Content-Type', value: 'text/plain;charset=UTF-8' },
          { name: 'Server', value: 'Apache' },
        ],
        cookies: [],
        content: {
          size: rawResponseText.length,
          mimeType: 'text/plain',
          text: rawResponseText,
        },
        redirectURL: '',
        headersSize: -1,
        bodySize: rawResponseText.length,
      },
      cache: {},
      timings: {
        blocked: 0,
        dns: 0,
        connect: 0,
        send: 1,
        wait: 40,
        receive: 9,
      },
      getContent: function(callback) {
        if (typeof callback === 'function') {
          callback(rawResponseText, 'utf-8');
        }
      },
    };

    return har;
  }

  /**
   * 构建声音 / SE / 语音静态资源 HAR 结构
   */
  buildSoundHar(url, size = 1000) {
    const packetId = `har_snd_${Date.now()}_${++this.seq}_${Math.random().toString(36).substring(2, 8)}`;
    let serverHost = this.resolveServerInfo().host;
    if (typeof url === 'string' && /^https?:\/\//i.test(url)) {
      try {
        serverHost = new URL(url).host;
      } catch (_) {}
    }
    const har = {
      id: packetId,
      harId: packetId,
      serverIPAddress: serverHost,
      time: 20,
      request: {
        method: 'GET',
        url: url,
        httpVersion: 'HTTP/1.1',
        headers: [
          { name: 'Host', value: serverHost },
        ],
        queryString: [],
        cookies: [],
        headersSize: -1,
        bodySize: 0,
      },
      response: {
        status: 200,
        statusText: 'OK',
        httpVersion: 'HTTP/1.1',
        headers: [
          { name: 'Date', value: new Date().toUTCString() },
          { name: 'Content-Type', value: 'audio/mp3' },
        ],
        cookies: [],
        content: {
          size: size,
          mimeType: 'audio/mp3',
        },
        redirectURL: '',
        headersSize: -1,
        bodySize: size,
      },
      cache: {},
      timings: {},
      getContent: function(callback) {
        if (typeof callback === 'function') callback('');
      },
    };
    return har;
  }

  /**
   * 分发 HAR 数据包至 chrome.devtools.network.onRequestFinished
   * 采用「宿主直接派发 + iframe 互斥通道投递 + 独立窗口同步」机制，严格杜绝双通道同时投递造成重复计数
   */
  dispatchHar(har) {
    if (!har) return;
    if (!har.id) {
      har.id = `har_${Date.now()}_${++this.seq}_${Math.random().toString(36).substring(2, 8)}`;
      har.harId = har.id;
    }

    // 1. 本地直发给本 window 注册的所有监听器
    if (typeof window !== 'undefined' && window.chrome && typeof window.chrome.__dispatchHar === 'function') {
      try {
        window.chrome.__dispatchHar(har);
      } catch (e) {
        console.error('[HarAdapter] Error in window.chrome.__dispatchHar:', e);
      }
    }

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

    const packet = {
      type: 'KC3_NETWORK_HAR',
      harData: serializableHar,
    };

    // 2. 互斥派发给所有 iframe：优先直接调用同源 iframe 的 chrome.__dispatchHar，不可用时降级使用 postMessage
    // 坚决避免同时 postMessage 和直接调用，导致同一数据包被重复派发 2 次引发计数器异常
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
                iframe.contentWindow.postMessage(packet, '*');
              }
            }
          } catch (_) {}
        });
      } catch (_) {}
    }

    // 3. 推送至独立的战略室或悬浮面板 BrowserWindow
    try {
      if (windowManager && typeof windowManager.sendToAll === 'function') {
        windowManager.sendToAll(packet);
      }
    } catch (_) {}
  }

  /**
   * 从 poi 宿主的 Redux 全局状态 (window.getStore) 同步已有游戏数据进 KC3
   * 当用户先启动游戏、后开启/切换 KC3 标签页时，自动合成 api_start2, api_get_member/require_info 与 api_port/port
   */
  syncCurrentPoiGameState() {
    if (typeof window === 'undefined' || typeof window.getStore !== 'function') return;

    try {
      const stateConst = window.getStore('const') || {};
      const stateInfo = window.getStore('info') || {};

      // 1. 同步 Master 基础数据（舰娘图鉴、装备图鉴等）
      if (stateConst.$ships && Object.keys(stateConst.$ships).length > 0) {
        console.info('[HarAdapter] Synthesizing initial api_start2/getData from poi store...');
        const isNonEmpty = (val) => Array.isArray(val)
          ? val.length > 0
          : !!(val && typeof val === 'object' && Object.keys(val).length > 0);
        const masterApiData = {
          api_mst_ship: Object.values(stateConst.$ships || {}),
          api_mst_slotitem: Object.values(stateConst.$equips || {}),
          api_mst_stype: Object.values(stateConst.$shipTypes || {}),
          api_mst_slotitem_equiptype: Object.values(stateConst.$equipTypes || {}),
          api_mst_useitem: Object.values(stateConst.$useitems || {}),
          api_mst_mission: Object.values(stateConst.$missions || {}),
          api_mst_maparea: Object.values(stateConst.$mapareas || {}),
          api_mst_mapinfo: Object.values(stateConst.$maps || {}),
          api_mst_shipgraph: Array.isArray(stateConst.$shipgraph) ? stateConst.$shipgraph : Object.values(stateConst.$graphs || {}),
        };
        const shipUpgrades = Array.isArray(stateConst.$shipUpgrades)
          ? stateConst.$shipUpgrades
          : Object.values(stateConst.$shipUpgrades || []);
        if (shipUpgrades.length > 0) {
          masterApiData.api_mst_shipupgrade = shipUpgrades;
        }
        if (isNonEmpty(stateConst.$exslotEquips)) {
          masterApiData.api_mst_equip_exslot = stateConst.$exslotEquips;
        }
        if (isNonEmpty(stateConst.$exslotEquipShips)) {
          masterApiData.api_mst_equip_exslot_ship = stateConst.$exslotEquipShips;
        }
        if (isNonEmpty(stateConst.$exslotEquipLimits)) {
          masterApiData.api_mst_equip_limit_exslot = stateConst.$exslotEquipLimits;
        }
        if (isNonEmpty(stateConst.$equipShip)) {
          masterApiData.api_mst_equip_ship = stateConst.$equipShip;
        }

        // 动态自动继承 POI Store 中所有原生与最新更新的 master 字段，确保伴随游戏更新永不报错
        Object.keys(stateConst).forEach((k) => {
          if (k.startsWith('api_mst_') && !masterApiData[k]) {
            masterApiData[k] = Array.isArray(stateConst[k]) ? stateConst[k] : Object.values(stateConst[k] || []);
          }
        });
        const start2Har = this.buildKcsapiHar('/kcsapi/api_start2/getData', 'POST', {}, masterApiData);
        this.dispatchHar(start2Har);
      }

      // 2. 同步装备库数据（使 KC3GearManager / 制空 / 索敌计算正常工作）
      if (stateInfo.equips && Object.keys(stateInfo.equips).length > 0) {
        console.info('[HarAdapter] Synthesizing initial api_get_member/require_info from poi store...');
        let useitemList = [];
        if (Array.isArray(stateInfo.useitems)) {
          useitemList = stateInfo.useitems.filter(Boolean);
        } else if (stateInfo.useitems && typeof stateInfo.useitems === 'object') {
          useitemList = Object.entries(stateInfo.useitems)
            .map(([idKey, item]) => {
              if (!item || typeof item !== 'object') return null;
              const apiId = Number(item.api_id || idKey);
              if (!apiId) return null;
              return Object.assign({ api_id: apiId, api_count: 0 }, item, { api_id: apiId });
            })
            .filter(Boolean);
        }
        const requireInfoData = {
          api_slot_item: Object.values(stateInfo.equips || {}),
          api_kdock: Array.isArray(stateInfo.kdocks) ? stateInfo.kdocks : Object.values(stateInfo.kdocks || []),
          api_unsetslot: {},
          api_extra_supply: 0,
        };
        if (useitemList.length > 0) {
          requireInfoData.api_useitem = useitemList;
        }
        const requireInfoHar = this.buildKcsapiHar('/kcsapi/api_get_member/require_info', 'POST', {}, requireInfoData);
        this.dispatchHar(requireInfoHar);
      }

      // 3. 同步母港数据（提督信息、舰队编成、舰娘列表、8 项资材）
      if (stateInfo.basic && stateInfo.basic.api_level) {
        console.info('[HarAdapter] Synthesizing initial api_port/port from poi store...');
        const rawMaterials = Array.isArray(stateInfo.resources) ? stateInfo.resources : [];
        const apiMaterials = Array.from({ length: 8 }, (_, idx) => ({
          api_id: idx + 1,
          api_value: (rawMaterials[idx] !== undefined && rawMaterials[idx] !== null) ? Number(rawMaterials[idx]) : 0,
        }));

        const rawFleets = Array.isArray(stateInfo.fleets) ? stateInfo.fleets : [];
        const apiDeckPort = rawFleets.map((fleet, idx) => ({
          api_member_id: (stateInfo.basic && stateInfo.basic.api_member_id) || 1,
          api_id: idx + 1,
          api_name: fleet.api_name || ('第' + (idx + 1) + '舰队'),
          api_ship: (fleet.api_ship || []).slice(0, 6),
          api_mission: (Array.isArray(fleet.api_mission) && fleet.api_mission.length >= 4) ? fleet.api_mission : [0, 0, 0, 0],
        }));

        const portApiData = {
          api_basic: stateInfo.basic,
          api_ship: Object.values(stateInfo.ships || {}),
          api_deck_port: apiDeckPort,
          api_material: apiMaterials,
          api_ndock: Object.values(stateInfo.repairs || stateInfo.ndocks || []),
          api_parallel_quest_count: stateInfo.basic.api_parallel_quest_count || 5,
          api_plane_info: stateInfo.plane_info || [],
        };

        const portHar = this.buildKcsapiHar('/kcsapi/api_port/port', 'POST', {}, portApiData);
        this.dispatchHar(portHar);
      }

      // 4. 同步已有任务列表数据（保持游戏内真实标题和文本，未翻译任务直接回退显示游戏原生内容）
      if (stateInfo.quests) {
        let questList = [];
        if (stateInfo.quests.activeQuests && typeof stateInfo.quests.activeQuests === 'object') {
          questList = Object.values(stateInfo.quests.activeQuests).map(q => (q && q.detail) ? q.detail : q).filter(Boolean);
        } else if (Array.isArray(stateInfo.quests.records)) {
          questList = stateInfo.quests.records;
        } else if (Array.isArray(stateInfo.quests.list)) {
          questList = stateInfo.quests.list;
        } else if (Array.isArray(stateInfo.quests)) {
          questList = stateInfo.quests;
        }
        if (questList.length > 0) {
          console.info('[HarAdapter] Synthesizing initial api_get_member/questlist from poi store, count:', questList.length);
          const questListHar = this.buildKcsapiHar('/kcsapi/api_get_member/questlist', 'POST', { api_tab_id: '0' }, {
            api_count: questList.length,
            api_disp_page: 1,
            api_exec_count: questList.filter(q => q && q.api_state === 2).length,
            api_list: questList,
          });
          this.dispatchHar(questListHar);
        }
      }
    } catch (e) {
      console.warn('[HarAdapter] Could not sync initial poi game state:', e);
    }
  }
}

export const harAdapter = new HarAdapter();
