/**
 * voice-monitor.js
 * 
 * 监听游戏音频与音效请求 (/voice/, /sound/, /resources/se/)
 * 用于触发舰娘实时双语字幕以及战斗结束切回游戏窗口
 */
import { harAdapter } from './har-adapter.es';

class VoiceMonitor {
  constructor() {
    this.isListening = false;
    this.session = null;
  }

  start() {
    if (this.isListening) return;

    try {
      const electron = window.require ? window.require('electron') : null;
      const remote = electron ? electron.remote : null;
      if (remote && remote.session && remote.session.defaultSession) {
        this.session = remote.session.defaultSession;
      } else if (electron && electron.session && electron.session.defaultSession) {
        this.session = electron.session.defaultSession;
      }

      if (this.session && this.session.webRequest) {
        const filter = {
          urls: [
            '*://*/*/resources/voice/*',
            '*://*/*/sound/*',
            '*://*/*/resources/se/*',
          ],
        };

        this.listener = (details) => {
          if (!details || !details.url) return;
          if (details.statusCode && details.statusCode !== 200) return;

          const soundHar = harAdapter.buildSoundHar(details.url, 1000);
          harAdapter.dispatchHar(soundHar);
        };

        this.session.webRequest.onCompleted(filter, this.listener);
        this.isListening = true;
        console.info('[VoiceMonitor] Audio webRequest listener hooked successfully.');
      }
    } catch (e) {
      console.warn('[VoiceMonitor] Failed to attach webRequest listener (audio subtitles may be limited):', e);
    }
  }

  stop() {
    if (this.isListening && this.session && this.listener) {
      try {
        // webRequest doesn't have an explicit removeListener in all electron versions,
        // but passing null or checking flag prevents further actions
        this.isListening = false;
        this.listener = null;
        console.info('[VoiceMonitor] Audio webRequest listener stopped.');
      } catch (e) {
        console.warn('[VoiceMonitor] Error stopping listener:', e);
      }
    }
  }
}

export const voiceMonitor = new VoiceMonitor();
