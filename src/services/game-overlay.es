/**
 * game-overlay.js
 * 
 * 游戏内覆盖层注入器：
 * 1. 妖精大破进击拦截遮罩 (Taiha Advance Blocker)
 * 2. 舰娘台词实时双语字幕 (Voice Subtitles)
 */
import path from 'path';

class GameOverlay {
  constructor() {
    this.injected = false;
    this.webview = null;
    this.boundMessageHandler = this.onRuntimeMessage.bind(this);
  }

  start() {
    console.info('[GameOverlay] Initializing game overlay manager...');
    if (typeof window !== 'undefined' && window.chrome && window.chrome.runtime) {
      window.chrome.runtime.onMessage.addListener(this.boundMessageHandler);
    }
    this.tryHookWebview();
  }

  stop() {
    console.info('[GameOverlay] Stopping game overlay manager...');
    if (typeof window !== 'undefined' && window.chrome && window.chrome.runtime) {
      window.chrome.runtime.onMessage.removeListener(this.boundMessageHandler);
    }
    this.clearOverlays();
  }

  getWebview() {
    if (typeof document === 'undefined') return null;
    return (
      document.querySelector('kan-game webview') ||
      document.querySelector('#game-container webview') ||
      document.querySelector('webview')
    );
  }

  tryHookWebview() {
    this.webview = this.getWebview();
    if (!this.webview) {
      // 延迟重试检测
      setTimeout(() => this.tryHookWebview(), 3000);
      return;
    }

    const onReady = () => {
      this.injectStylesAndContainers();
    };

    if (this.webview.isLoading && this.webview.isLoading()) {
      this.webview.addEventListener('dom-ready', onReady);
    } else {
      this.injectStylesAndContainers();
    }
  }

  injectStylesAndContainers() {
    if (!this.webview) return;

    const code = `
      (function() {
        if (window.__KC3_OVERLAY_INJECTED) return;
        window.__KC3_OVERLAY_INJECTED = true;

        const style = document.createElement('style');
        style.innerHTML = \`
          .kc3-overlay-root {
            position: absolute;
            top: 0; left: 0; width: 100%; height: 100%;
            pointer-events: none;
            z-index: 999999;
            overflow: hidden;
            font-family: "Ubuntu", "Helvetica Neue", "Microsoft Yahei", sans-serif;
          }
          .kc3-blocker-mask {
            display: none;
            position: absolute;
            right: 0px;
            bottom: 0px;
            width: 320px;
            height: 320px;
            pointer-events: auto;
            cursor: pointer;
            background: rgba(255, 0, 0, 0.45);
            border: 4px solid #ff1100;
            border-radius: 12px;
            box-shadow: 0 0 30px rgba(255, 0, 0, 0.8);
            animation: kc3Pulse 1s infinite alternate;
          }
          .kc3-blocker-mask.enlarged {
            right: 0px; bottom: 0px; width: 480px; height: 480px;
          }
          .kc3-blocker-fairy {
            width: 100%; height: 100%;
            background-repeat: no-repeat;
            background-position: center;
            background-size: contain;
          }
          .kc3-blocker-text {
            position: absolute;
            bottom: 12px;
            left: 0; right: 0;
            text-align: center;
            color: #fff;
            font-weight: bold;
            font-size: 20px;
            text-shadow: 0 0 8px #000, 0 0 16px #ff0000;
          }
          .kc3-subtitles-box {
            position: absolute;
            bottom: 8px;
            left: 50%;
            transform: translateX(-50%);
            max-width: 85%;
            padding: 8px 18px;
            background: rgba(0, 0, 0, 0.75);
            border: 1px solid rgba(255, 255, 255, 0.3);
            border-radius: 8px;
            color: #ffffff;
            font-size: 18px;
            line-height: 1.4;
            text-align: center;
            text-shadow: 0 1px 4px #000;
            pointer-events: none;
            display: none;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.5);
            transition: opacity 0.5s ease;
          }
          .kc3-subtitles-box.abyssal {
            border-color: #ff3344;
            color: #ff99aa;
            text-shadow: 0 0 8px #ff0000;
          }
          @keyframes kc3Pulse {
            from { box-shadow: 0 0 15px rgba(255, 0, 0, 0.6); }
            to { box-shadow: 0 0 45px rgba(255, 0, 0, 1); }
          }
        \`;
        document.head.appendChild(style);

        const root = document.createElement('div');
        root.className = 'kc3-overlay-root';
        root.innerHTML = \`
          <div id="kc3-blocker" class="kc3-blocker-mask">
            <div id="kc3-fairy" class="kc3-blocker-fairy"></div>
            <div class="kc3-blocker-text">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align: middle; margin-right: 6px; display: inline-block;">
                <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/>
                <line x1="12" y1="9" x2="12" y2="13"/>
                <line x1="12" y1="17" x2="12.01" y2="17"/>
              </svg>
              <span>警告：检测到大破！点击解除拦截</span>
            </div>
          </div>
          <div id="kc3-subtitles" class="kc3-subtitles-box">
            <span id="kc3-subtitle-text"></span>
          </div>
        \`;
        document.body.appendChild(root);

        const blocker = document.getElementById('kc3-blocker');
        blocker.addEventListener('click', () => {
          blocker.style.display = 'none';
        });

        // 绑定键盘 F10 快速清除遮罩
        window.addEventListener('keydown', (e) => {
          if (e.keyCode === 121) {
            blocker.style.display = 'none';
            document.getElementById('kc3-subtitles').style.display = 'none';
          }
        });
      })();
    `;

    try {
      this.webview.executeJavaScript(code);
      this.injected = true;
      console.info('[GameOverlay] Injected CSS and Overlay DOM into game webview.');
    } catch (e) {
      console.warn('[GameOverlay] Error executing script in webview:', e);
    }
  }

  onRuntimeMessage(request, sender, callback) {
    if (!request) return;

    if (request.action === 'showNextBlock') {
      this.showNextBlock(request);
      if (typeof callback === 'function') callback({ success: true });
    } else if (request.action === 'clearOverlays') {
      this.clearOverlays();
      if (typeof callback === 'function') callback({ success: true });
    } else if (request.action === 'subtitle') {
      this.showSubtitle(request);
      if (typeof callback === 'function') callback({ success: true });
    }
  }

  showNextBlock(options = {}) {
    const webview = this.getWebview();
    if (!webview) return;

    const large = !!options.large;
    const fairyId = Math.floor(Math.random() * 6);
    const fairyUrl = `assets/img/ui/fairy_compass_${fairyId}.png`;

    const code = `
      (function() {
        const blocker = document.getElementById('kc3-blocker');
        if (!blocker) return;
        blocker.className = 'kc3-blocker-mask' + (${large} ? ' enlarged' : '');
        blocker.style.display = 'block';
      })();
    `;
    try {
      webview.executeJavaScript(code);
    } catch (e) {
      console.warn('[GameOverlay] Failed to trigger showNextBlock:', e);
    }
  }

  clearOverlays() {
    const webview = this.getWebview();
    if (!webview) return;

    const code = `
      (function() {
        const blocker = document.getElementById('kc3-blocker');
        if (blocker) blocker.style.display = 'none';
        const sub = document.getElementById('kc3-subtitles');
        if (sub) sub.style.display = 'none';
      })();
    `;
    try {
      webview.executeJavaScript(code);
    } catch (e) {
      console.warn('[GameOverlay] Failed to clear overlays:', e);
    }
  }

  showSubtitle(options = {}) {
    const webview = this.getWebview();
    if (!webview) return;

    let text = options.subtitle || options.text || '';
    if (!text && options.shipID && options.voiceNum) {
      text = `[舰娘台词: ID ${options.shipID} - 语音 ${options.voiceNum}]`;
    }
    if (!text) return;

    const isAbyssal = options.voicetype === 'abyssal';
    const duration = options.duration || Math.max(3000, text.length * 90);

    const code = `
      (function() {
        const sub = document.getElementById('kc3-subtitles');
        const textSpan = document.getElementById('kc3-subtitle-text');
        if (!sub || !textSpan) return;

        textSpan.innerText = ${JSON.stringify(text)};
        sub.className = 'kc3-subtitles-box' + (${isAbyssal} ? ' abyssal' : '');
        sub.style.display = 'block';
        sub.style.opacity = '1';

        if (window.__kc3SubTimer) clearTimeout(window.__kc3SubTimer);
        window.__kc3SubTimer = setTimeout(() => {
          sub.style.opacity = '0';
          setTimeout(() => { sub.style.display = 'none'; }, 500);
        }, ${duration});
      })();
    `;
    try {
      webview.executeJavaScript(code);
    } catch (e) {
      console.warn('[GameOverlay] Failed to show subtitle:', e);
    }
  }
}

export const gameOverlay = new GameOverlay();
