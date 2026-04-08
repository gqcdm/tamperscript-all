// ==UserScript==
// @name         JAVHD Full Video Auto Inline
// @namespace    https://local.audit/
//@icon    data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAABPElEQVR4Ae3XNUxDARAG4IaJmRFfcSZkD7oyYnsCe9iDu4+dcPcZd9et7u76erzDvd7D/uSvt/e1fcoBANJy/gFxzSLSvn2ghK2ULUSgUpz3FhD64V4QL4fHsIVI9yUgnxpQTQ1ooAZMfPSCx3h7/GXsLg+IDW4YPjVD7qDUZ8BZqAAvo7YwkNUr8QqIYmsLBQBvJ7eJoWJCBS4GANO2bvAKSMI7oQI89kDiAMy+2OEVUBgOwMKNFTByk9sroMYb4H28A2YuLYAx2hmvgF5qwEo4/oJFP/4CfjgApzIHYHaE9i8B0WyZUAESW0SA633togYYDwCmZe3r1TD98U44NkQSoxtSu7/eEJWFGoCbYr7OBdxDE2T3ed8U17EFqiKASw3YpAZoqAFSQoAMAaV4g2C4GGfTn5gAAGn/AbfCVrc/k+BxtQAAAABJRU5ErkJggg==
// @version      2.0.0
// @description  页面加载后自动获取最高分辨率并直接替换 javplayer 播放器
// @author       果氢
// @match        *://*.javhd.*/*
// @run-at       document-start
// @grant        none
// ==/UserScript==
// PoC 来源：https://linux.do/t/topic/1920838

(function () {
  'use strict';

  const CFG = {
    DEBUG: true,
    KEY_SEEK_SECONDS: 5,
    KEY_VOLUME_STEP: 0.1,
    USE_ARTPLAYER: true,
    ENABLE_GESTURE: true,
    ARTPLAYER_JS_URL: 'https://cdn.jsdelivr.net/npm/artplayer@latest/dist/artplayer.js',
    ARTPLAYER_PLUGIN_AUTO_THUMBNAIL_URL: 'https://cdn.jsdelivr.net/npm/artplayer-plugin-auto-thumbnail@latest/dist/artplayer-plugin-auto-thumbnail.js',
    ARTPLAYER_PLUGIN_DOCUMENT_PIP_URL: 'https://cdn.jsdelivr.net/npm/artplayer-plugin-document-pip@latest/dist/artplayer-plugin-document-pip.js',
  };

  const state = {
    videoId: null,
    apiUrl: null,
    fullData: null,
    sourceList: [],
    bestSource: null,
    playerMounted: false,
    hotkeyBound: false,
    artplayerReady: false,
    artplayerInstance: null,
    sizeSyncBound: false,
  };

  function log(...args) {
    if (CFG.DEBUG && typeof console !== 'undefined') {
      console.log('[JAVHD-AUTO]', ...args);
    }
  }

  function langPrefix(pathname = location.pathname) {
    const matched = pathname.match(/^\/([a-z]{2})(\/|$)/i);
    return matched ? matched[1].toLowerCase() : 'zh';
  }

  function rewritePlayerApiUrl(inputUrl) {
    try {
      const url = new URL(inputUrl, location.origin);
      if (!url.pathname.includes('/player_api')) {
        return inputUrl;
      }
      url.searchParams.set('is_trailer', '0');
      return url.toString();
    } catch {
      return inputUrl;
    }
  }

  function patchFetch() {
    const rawFetch = window.fetch.bind(window);
    window.fetch = function patchedFetch(input, init) {
      try {
        if (typeof input === 'string') {
          input = rewritePlayerApiUrl(input);
        } else if (input instanceof Request) {
          const nextUrl = rewritePlayerApiUrl(input.url);
          if (nextUrl !== input.url) {
            input = new Request(nextUrl, input);
          }
        }
      } catch (error) {
        log('patchFetch error:', error);
      }
      return rawFetch(input, init);
    };
  }

  function patchXHR() {
    const rawOpen = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function patchedOpen(method, url, ...rest) {
      try {
        if (typeof url === 'string') {
          url = rewritePlayerApiUrl(url);
        }
      } catch (error) {
        log('patchXHR error:', error);
      }
      return rawOpen.call(this, method, url, ...rest);
    };
  }

  function patchContentPathAttrs() {
    const nodes = document.querySelectorAll('[content-path*="player_api"]');
    nodes.forEach((node) => {
      const contentPath = node.getAttribute('content-path');
      if (!contentPath) {
        return;
      }

      const patched = rewritePlayerApiUrl(contentPath);
      if (patched !== contentPath) {
        node.setAttribute('content-path', patched);
        log('content-path patched:', patched);
      }
    });
  }

  function hideCaptionByClass() {
    if (document.getElementById('javhd-auto-hide-caption-style')) {
      return;
    }
    const style = document.createElement('style');
    style.id = 'javhd-auto-hide-caption-style';
    style.textContent = '.adaptive-page-video__player-caption{display:none !important;}';
    document.head?.appendChild(style);
  }

  function resolveHotkeyAction(key) {
    const map = {
      ArrowRight: { type: 'seek', value: CFG.KEY_SEEK_SECONDS },
      l: { type: 'seek', value: CFG.KEY_SEEK_SECONDS },
      ArrowLeft: { type: 'seek', value: -CFG.KEY_SEEK_SECONDS },
      j: { type: 'seek', value: -CFG.KEY_SEEK_SECONDS },
      ArrowUp: { type: 'volume', value: CFG.KEY_VOLUME_STEP },
      ArrowDown: { type: 'volume', value: -CFG.KEY_VOLUME_STEP },
      m: { type: 'muteToggle' },
      k: { type: 'playToggle' },
      ' ': { type: 'playToggle' },
      f: { type: 'fullscreen' },
      '[': { type: 'qualityStep', value: -1 },
      ']': { type: 'qualityStep', value: 1 },
    };
    if (map[key]) {
      return map[key];
    }
    if (/^[0-9]$/.test(String(key))) {
      return { type: 'seekPercent', value: Number(key) / 10 };
    }
    return null;
  }

  function isEditableTarget(target) {
    if (!target) {
      return false;
    }
    const tag = String(target.tagName || '').toLowerCase();
    return tag === 'input'
      || tag === 'textarea'
      || tag === 'select'
      || target.isContentEditable;
  }

  function loadScriptOnce(src) {
    return new Promise((resolve, reject) => {
      const exists = document.querySelector(`script[data-javhd-src="${src}"]`);
      if (exists && exists.dataset.loaded === '1') {
        resolve();
        return;
      }
      if (exists) {
        exists.addEventListener('load', () => resolve(), { once: true });
        exists.addEventListener('error', () => reject(new Error(`load script failed: ${src}`)), { once: true });
        return;
      }

      const script = document.createElement('script');
      script.src = src;
      script.async = true;
      script.dataset.javhdSrc = src;
      script.addEventListener('load', () => {
        script.dataset.loaded = '1';
        resolve();
      }, { once: true });
      script.addEventListener('error', () => reject(new Error(`load script failed: ${src}`)), { once: true });
      document.head?.appendChild(script);
    });
  }

  function getArtplayerScriptUrls(config = CFG) {
    return [
      config.ARTPLAYER_JS_URL || config.artplayer,
      config.ARTPLAYER_PLUGIN_AUTO_THUMBNAIL_URL || config.autoThumbnail,
      config.ARTPLAYER_PLUGIN_DOCUMENT_PIP_URL || config.documentPip,
    ].filter(Boolean);
  }

  function createArtplayerPlugins(runtime = window) {
    const plugins = [];
    const autoThumbnailFactory = runtime?.artplayerPluginAutoThumbnail || runtime?.pluginAutoThumbnail;
    const documentPipFactory = runtime?.artplayerPluginDocumentPip || runtime?.pluginDocumentPip;

    if (typeof autoThumbnailFactory === 'function') {
      plugins.push(autoThumbnailFactory());
    }

    if (typeof documentPipFactory === 'function') {
      plugins.push(documentPipFactory());
    }

    return plugins;
  }

  async function tryInitArtPlayer(container, source, sources = []) {
    if (!CFG.USE_ARTPLAYER || !container || state.artplayerReady) {
      return;
    }

    try {
      await loadScriptOnce(CFG.ARTPLAYER_JS_URL);
      for (const scriptUrl of getArtplayerScriptUrls(CFG).slice(1)) {
        if (!scriptUrl) {
          continue;
        }
        try {
          await loadScriptOnce(scriptUrl);
        } catch (error) {
          log('artplayer plugin load skipped:', scriptUrl, error);
        }
      }
      if (window.Artplayer) {
        const quality = normalizeSources(sources).map((item) => ({
          html: item.label,
          url: item.src,
          default: item.src === source.src,
        }));
        const plugins = createArtplayerPlugins(window);

        if (state.artplayerInstance && typeof state.artplayerInstance.destroy === 'function') {
          state.artplayerInstance.destroy(false);
        }

        state.artplayerInstance = new window.Artplayer({
          container,
          url: source.src,
          autoplay: true,
          fullscreen: true,
          fullscreenWeb: true,
          setting: true,
          playbackRate: true,
          pip: true,
          hotkey: true,
          autoSize: true,
          mutex: true,
          playsInline: true,
          quality,
          plugins,
          controls: CFG.ENABLE_GESTURE ? [
            {
              position: 'right',
              html: '手势',
              tooltip: '已开启',
            },
          ] : [],
          moreVideoAttr: {
            playsInline: true,
            'webkit-playsinline': 'true',
            'x5-playsinline': 'true',
            preload: 'auto',
          },
        });
        if (CFG.ENABLE_GESTURE) {
          bindArtPlayerGestures(state.artplayerInstance);
        }
        state.artplayerReady = true;
      }
    } catch (error) {
      log('artplayer init skipped:', error);
    }
  }

  function bindArtPlayerGestures(art) {
    const video = art?.video;
    const root = art?.template?.$player || art?.container;
    if (!video || !root || root.dataset.javhdGestureBound === '1') {
      return;
    }

    root.dataset.javhdGestureBound = '1';
    let startX = 0;
    let startY = 0;
    let startTime = 0;
    let startVolume = 0;
    let mode = '';

    root.addEventListener('touchstart', (event) => {
      const touch = event.touches?.[0];
      if (!touch) {
        return;
      }
      startX = touch.clientX;
      startY = touch.clientY;
      startTime = Number(video.currentTime || 0);
      startVolume = Number(video.volume || 0);
      mode = '';
    }, { passive: true });

    root.addEventListener('touchmove', (event) => {
      const touch = event.touches?.[0];
      if (!touch) {
        return;
      }

      const dx = touch.clientX - startX;
      const dy = touch.clientY - startY;
      if (!mode) {
        mode = Math.abs(dx) >= Math.abs(dy) ? 'seek' : 'volume';
      }

      if (mode === 'seek') {
        if (!Number.isFinite(video.duration) || video.duration <= 0) {
          return;
        }
        const seconds = dx / 8;
        video.currentTime = Math.max(0, Math.min(video.duration, startTime + seconds));
      } else if (mode === 'volume') {
        const delta = -dy / 320;
        video.volume = Math.max(0, Math.min(1, startVolume + delta));
        video.muted = false;
      }
    }, { passive: true });
  }

  function applyAdaptiveContainerSize(root, inner) {
    if (!root || !root.style) {
      return false;
    }

    const width = Number(inner?.clientWidth || 0);
    const height = Number(inner?.clientHeight || 0);

    if (width > 0 && height > 0) {
      root.style.width = `${Math.round(width)}px`;
      root.style.height = `${Math.round(height)}px`;
      root.style.minHeight = `${Math.round(height)}px`;
      return true;
    }

    root.style.width = '100%';
    root.style.height = '100%';
    if (!root.style.minHeight) {
      root.style.minHeight = '360px';
    }
    return false;
  }

  function bindAdaptiveContainerSize(root) {
    if (!root) {
      return;
    }

    const update = () => {
      const playerInner = document.querySelector('.player__inner');
      const synced = applyAdaptiveContainerSize(root, playerInner);
      if (!synced) {
        log('size sync fallback 100%');
      }
    };

    update();
    if (state.sizeSyncBound) {
      return;
    }

    state.sizeSyncBound = true;
    window.addEventListener('resize', update, { passive: true });
  }

  function bindKeyboardControls(root, video, qualitySelect) {
    if (state.hotkeyBound || !video) {
      return;
    }

    window.addEventListener('keydown', (event) => {
      if (isEditableTarget(event.target)) {
        return;
      }
      if (!document.contains(video)) {
        state.hotkeyBound = false;
        return;
      }

      const action = resolveHotkeyAction(event.key);
      if (!action) {
        return;
      }
      event.preventDefault();

      if (action.type === 'playToggle') {
        if (video.paused) {
          video.play().catch((error) => log('hotkey play blocked:', error));
        } else {
          video.pause();
        }
        return;
      }

      if (action.type === 'seek') {
        const next = Math.max(0, Number(video.currentTime || 0) + action.value);
        video.currentTime = Number.isFinite(video.duration) ? Math.min(next, video.duration) : next;
        return;
      }

      if (action.type === 'seekPercent') {
        if (Number.isFinite(video.duration) && video.duration > 0) {
          video.currentTime = video.duration * action.value;
        }
        return;
      }

      if (action.type === 'volume') {
        const nextVolume = Math.max(0, Math.min(1, Number(video.volume || 0) + action.value));
        video.muted = false;
        video.volume = nextVolume;
        return;
      }

      if (action.type === 'muteToggle') {
        video.muted = !video.muted;
        return;
      }

      if (action.type === 'fullscreen') {
        const holder = video;
        const requestFullscreen = holder.requestFullscreen || holder.webkitRequestFullscreen;
        if (typeof requestFullscreen === 'function') {
          requestFullscreen.call(holder);
        }
        return;
      }

      if (action.type === 'qualityStep' && qualitySelect) {
        const nextIndex = qualitySelect.selectedIndex + action.value;
        if (nextIndex >= 0 && nextIndex < qualitySelect.options.length) {
          qualitySelect.selectedIndex = nextIndex;
          qualitySelect.dispatchEvent(new Event('change', { bubbles: true }));
        }
      }
    }, { passive: false });

    state.hotkeyBound = true;
  }

  function extractVideoId(doc = document, href = location.href) {
    const currentUrl = new URL(href, location.origin);
    const videoIdFromQuery = currentUrl.searchParams.get('videoId');
    if (videoIdFromQuery && /^\d+$/.test(videoIdFromQuery)) {
      return videoIdFromQuery;
    }

    const playerNode = doc.querySelector('[content-path*="player_api"]');
    if (playerNode) {
      const contentPath = playerNode.getAttribute('content-path') || '';
      const matched = contentPath.match(/videoId=(\d+)/i);
      if (matched) {
        return matched[1];
      }
    }

    const joinLink = doc.querySelector('a[href*="join?cms_id="]');
    if (joinLink) {
      const matched = (joinLink.getAttribute('href') || '').match(/cms_id=(\d+)/i);
      if (matched) {
        return matched[1];
      }
    }

    const html = doc.documentElement?.innerHTML || '';
    const fallbackMatched = html.match(/(?:videoId|cms_id)=(\d+)/i);
    return fallbackMatched ? fallbackMatched[1] : null;
  }

  function makeApiUrl(videoId, origin = location.origin, pathname = location.pathname) {
    return `${origin}/${langPrefix(pathname)}/player_api?videoId=${videoId}&is_trailer=0`;
  }

  function normalizeSources(sources = []) {
    const list = sources
      .filter((source) => source && source.src)
      .map((source) => ({
        ...source,
        _res: Number(String(source.res || '').replace(/[^\d]/g, '')) || 0,
        label: source.res || source.label || 'Auto',
      }))
      .sort((left, right) => right._res - left._res);

    const used = new Set();
    return list.filter((item) => {
      if (used.has(item.src)) {
        return false;
      }
      used.add(item.src);
      return true;
    });
  }

  function pickBestSource(sources = []) {
    return normalizeSources(sources)[0] || null;
  }

  async function fetchFullData(videoId) {
    const apiUrl = makeApiUrl(videoId);
    const response = await fetch(apiUrl, {
      credentials: 'include',
      headers: {
        accept: 'application/json, text/javascript, */*; q=0.01',
      },
    });

    const body = await response.text();
    let json;
    try {
      json = JSON.parse(body);
    } catch {
      throw new Error(`player_api 不是 JSON，status=${response.status}`);
    }

    if (!json || !Array.isArray(json.sources) || json.sources.length === 0) {
      throw new Error(`player_api 无 sources，status=${response.status}`);
    }

    return {
      apiUrl,
      json,
      status: response.status,
    };
  }

  function escapeHtml(text) {
    return String(text || '').replace(/[&<>"']/g, (char) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }[char]));
  }

  function buildBestDownloadFileName(title, source = {}) {
    const safeTitle = String(title || 'javhd')
      .trim()
      .replace(/[\\/:*?"<>|]/g, '-')
      .replace(/\s+/g, ' ')
      .slice(0, 80)
      || 'javhd';
    const quality = String(source.res || source.label || 'best')
      .trim()
      .replace(/[\\/:*?"<>|]/g, '-')
      || 'best';
    return `${safeTitle}-${quality}.mp4`;
  }

  async function downloadByBlob(href, filename, doc = document) {
    if (!href || !doc?.body || typeof doc.createElement !== 'function') {
      return false;
    }
    try {
      const response = await fetch(href, { credentials: 'include' });
      if (!response.ok) {
        throw new Error(`download fetch failed: ${response.status}`);
      }
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = doc.createElement('a');
      anchor.href = objectUrl;
      anchor.download = filename;
      anchor.style.display = 'none';
      doc.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 15000);
      return true;
    } catch (error) {
      log('blob download failed, fallback to direct link:', error);
      return false;
    }
  }

  function downloadByAnchor(href, filename, doc = document) {
    if (!href || !doc?.body || typeof doc.createElement !== 'function') {
      return false;
    }
    const anchor = doc.createElement('a');
    anchor.href = href;
    anchor.download = filename;
    anchor.rel = 'noopener noreferrer';
    anchor.style.display = 'none';
    doc.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    return true;
  }

  async function triggerBrowserDownload(href, filename, doc = document) {
    const blobOk = await downloadByBlob(href, filename, doc);
    if (blobOk) {
      return true;
    }
    return downloadByAnchor(href, filename, doc);
  }

  function patchJoinDownloadTargets({
    source,
    doc = document,
    title = document?.title || 'javhd',
    onDownload = triggerBrowserDownload,
  } = {}) {
    if (!source?.src || !doc?.querySelectorAll) {
      return 0;
    }

    const nodes = Array.from(doc.querySelectorAll('.video-info__join'));
    const filename = buildBestDownloadFileName(title, source);
    let patchedCount = 0;

    nodes.forEach((node) => {
      if (!node || node.dataset?.javhdDownloadPatched === '1') {
        return;
      }

      const anchor = String(node.tagName || '').toUpperCase() === 'A'
        ? node
        : node.querySelector?.('a');
      const target = anchor || node;

      if (target.dataset) {
        target.dataset.javhdDownloadPatched = '1';
      }

      if (typeof target.setAttribute === 'function') {
        target.setAttribute('href', source.src);
        target.setAttribute('download', filename);
        target.setAttribute('target', '_blank');
        target.setAttribute('rel', 'noopener noreferrer');
        target.setAttribute('data-javhd-download-ready', '1');
      }
      target.href = source.src;
      target.download = filename;

      if (typeof target.addEventListener === 'function') {
        target.addEventListener('click', async (event) => {
          event.preventDefault();
          if (typeof event.stopPropagation === 'function') {
            event.stopPropagation();
          }
          await onDownload(source.src, filename, doc);
        }, { capture: true });
      }

      const label = `Download ${source.res || source.label || 'Best'}`;
      if (anchor && anchor.textContent != null) {
        anchor.textContent = label;
      } else if (target && target.textContent != null) {
        target.textContent = label;
      }

      patchedCount += 1;
    });

    return patchedCount;
  }

  function buildInlinePlayerMarkup(src, title = 'JAVHD Player', sources = []) {
    const safeSrc = escapeHtml(src);
    const safeTitle = escapeHtml(title);
    const safeOptions = normalizeSources(sources).map((item) => `
      <option value="${escapeHtml(item.src)}">${escapeHtml(item.label)}</option>
    `).join('');
    const qualityControl = (!CFG.USE_ARTPLAYER && safeOptions)
      ? `<label style="position:absolute;right:12px;top:12px;z-index:2;">
          <select data-javhd-quality-select="true" style="padding:4px 8px;border-radius:6px;border:1px solid #666;background:#111;color:#fff;">
            ${safeOptions}
          </select>
        </label>`
      : '';
    return `
      <div id="jplayer-player-container" data-javhd-auto-player="true" style="position:relative;width:100%;height:100%;min-height:360px;background:#000;border-radius:12px;overflow:hidden;">
        ${qualityControl}
        <video
          controls
          autoplay
          playsinline
          preload="auto"
          style="display:block;width:100%;height:100%;min-height:0;background:#000;object-fit:contain;"
          src="${safeSrc}"
          title="${safeTitle}"
        ></video>
      </div>
    `.trim();
  }

  function mountInlinePlayer(source, sources = []) {
    if (!source || !source.src) {
      return false;
    }

    const playerInner = document.querySelector('.player__inner');
    const fallbackHost = document.getElementById('jplayer-player-container') || document.getElementById('javplayer');
    const host = playerInner || fallbackHost;
    if (!host || !(host instanceof Element)) {
      return false;
    }

    const markup = buildInlinePlayerMarkup(
      source.src,
      state.fullData?.title || document.title || 'JAVHD Player',
      sources
    );
    host.replaceChildren();
    host.insertAdjacentHTML('afterbegin', markup);
    state.playerMounted = true;

    const root = host.querySelector('[data-javhd-auto-player="true"]') || document.querySelector('[data-javhd-auto-player="true"]');
    const video = root?.querySelector('video');
    const qualitySelect = root?.querySelector('[data-javhd-quality-select="true"]');
    tryInitArtPlayer(root, source, sources);

    if (video) {
      bindAdaptiveContainerSize(root);
      bindKeyboardControls(root, video, qualitySelect);

      video.addEventListener('error', () => {
        log('video load error:', source.src);
      }, { once: true });

      if (!CFG.USE_ARTPLAYER) {
        const playPromise = video.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch((error) => {
            log('autoplay blocked:', error);
          });
        }
      }

      if (!CFG.USE_ARTPLAYER && qualitySelect) {
        qualitySelect.value = source.src;
        qualitySelect.addEventListener('change', () => {
          const nextSrc = qualitySelect.value;
          if (!nextSrc || nextSrc === video.currentSrc || nextSrc === video.src) {
            return;
          }

          const keepTime = Number(video.currentTime || 0);
          const shouldPlay = !video.paused;

          video.src = nextSrc;
          video.load();

          video.addEventListener('loadedmetadata', () => {
            if (keepTime > 0 && Number.isFinite(video.duration)) {
              video.currentTime = Math.min(keepTime, Math.max(video.duration - 1, 0));
            }
            if (shouldPlay) {
              const playAfterSwitch = video.play();
              if (playAfterSwitch && typeof playAfterSwitch.catch === 'function') {
                playAfterSwitch.catch((error) => {
                  log('quality switch autoplay blocked:', error);
                });
              }
            }
          }, { once: true });
        });
      }
    }

    log('inline player mounted:', source.res || source.label || source.src);
    return true;
  }

  async function ensureResolved(forceRefresh = false) {
    patchContentPathAttrs();

    if (!forceRefresh && state.bestSource?.src) {
      patchJoinDownloadTargets({
        source: state.bestSource,
        title: state.fullData?.title || document.title || 'JAVHD',
      });
      return state.bestSource;
    }

    const videoId = extractVideoId();
    if (!videoId) {
      throw new Error('未识别到 videoId/cms_id');
    }

    state.videoId = videoId;
    const { apiUrl, json, status } = await fetchFullData(videoId);
    state.apiUrl = apiUrl;
    state.fullData = json;
    state.sourceList = normalizeSources(json.sources);
    state.bestSource = state.sourceList[0] || null;

    if (!state.bestSource?.src) {
      throw new Error('未获取到可用完整源');
    }

    patchJoinDownloadTargets({
      source: state.bestSource,
      title: state.fullData?.title || document.title || 'JAVHD',
    });

    log('full data', json);
    log('player_api status', status, apiUrl);
    return state.bestSource;
  }

  async function mountBestSource() {
    if (state.playerMounted) {
      patchJoinDownloadTargets({
        source: state.bestSource,
        title: state.fullData?.title || document.title || 'JAVHD',
      });
      return true;
    }

    const source = await ensureResolved(false);
    return mountInlinePlayer(source, state.sourceList);
  }

  function watchForPlayerHost() {
    if (mountInlinePlayer(state.bestSource || {}, state.sourceList)) {
      patchJoinDownloadTargets({
        source: state.bestSource,
        title: state.fullData?.title || document.title || 'JAVHD',
      });
      return;
    }

    const observer = new MutationObserver(async () => {
      if (state.bestSource?.src) {
        patchJoinDownloadTargets({
          source: state.bestSource,
          title: state.fullData?.title || document.title || 'JAVHD',
        });
      }
      if (state.playerMounted) {
        observer.disconnect();
        return;
      }

      try {
        const mounted = await mountBestSource();
        if (mounted) {
          observer.disconnect();
        }
      } catch (error) {
        log('observer mount failed:', error);
      }
    });

    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
    });

    window.setTimeout(() => {
      if (!state.playerMounted) {
        observer.disconnect();
      }
    }, 15000);
  }

  function boot() {
    patchFetch();
    patchXHR();
    hideCaptionByClass();

    mountBestSource()
      .then((mounted) => {
        if (!mounted) {
          watchForPlayerHost();
        }
      })
      .catch((error) => {
        log('auto mount failed:', error);
        watchForPlayerHost();
      });
  }

  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    boot();
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      buildInlinePlayerMarkup,
      applyAdaptiveContainerSize,
      createArtplayerPlugins,
      extractVideoId,
      getArtplayerScriptUrls,
      makeApiUrl,
      normalizeSources,
      buildBestDownloadFileName,
      patchJoinDownloadTargets,
      pickBestSource,
      resolveHotkeyAction,
      rewritePlayerApiUrl,
    };
  }
})();
