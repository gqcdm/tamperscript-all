const assert = require('node:assert/strict');

const {
  pickBestSource,
  normalizeSources,
  buildInlinePlayerMarkup,
  applyAdaptiveContainerSize,
  buildBestDownloadFileName,
  patchJoinDownloadTargets,
  resolveHotkeyAction,
  getArtplayerScriptUrls,
  createArtplayerPlugins,
} = require('./JAVHD Full Video-1.0.0.user.js');

async function run() {
  assert.deepEqual(
    pickBestSource([
      { src: 'https://cdn.example.com/720.mp4', res: '720p' },
      { src: 'https://cdn.example.com/1080.mp4', res: '1080p' },
      { src: 'https://cdn.example.com/480.mp4', res: '480p' },
    ]),
    {
      src: 'https://cdn.example.com/1080.mp4',
      res: '1080p',
      _res: 1080,
      label: '1080p',
    }
  );

  const normalized = normalizeSources([
    { src: 'https://cdn.example.com/720.mp4', res: '720p' },
    { src: 'https://cdn.example.com/1080.mp4', res: '1080p' },
  ]);
  assert.deepEqual(normalized.map((item) => item.label), ['1080p', '720p']);

  const markup = buildInlinePlayerMarkup(
    'https://cdn.example.com/1080.mp4',
    '示例标题',
    normalized
  );
  assert.match(markup, /<video[\s\S]*controls[\s\S]*autoplay[\s\S]*playsinline/i);
  assert.match(markup, /https:\/\/cdn\.example\.com\/1080\.mp4/);
  assert.match(markup, /示例标题/);
  assert.match(markup, /id="jplayer-player-container"/);

  assert.deepEqual(resolveHotkeyAction('ArrowRight'), { type: 'seek', value: 5 });
  assert.deepEqual(resolveHotkeyAction('ArrowLeft'), { type: 'seek', value: -5 });
  assert.deepEqual(resolveHotkeyAction('m'), { type: 'muteToggle' });
  assert.deepEqual(resolveHotkeyAction('7'), { type: 'seekPercent', value: 0.7 });

  const rootA = { style: {} };
  const synced = applyAdaptiveContainerSize(rootA, { clientWidth: 960, clientHeight: 540 });
  assert.equal(synced, true);
  assert.equal(rootA.style.width, '960px');
  assert.equal(rootA.style.height, '540px');

  const rootB = { style: {} };
  const fallback = applyAdaptiveContainerSize(rootB, null);
  assert.equal(fallback, false);
  assert.equal(rootB.style.width, '100%');
  assert.equal(rootB.style.height, '100%');

  const scriptUrls = getArtplayerScriptUrls({
    artplayer: 'https://cdn.example.com/artplayer.js',
    autoThumbnail: 'https://cdn.example.com/auto-thumbnail.js',
    documentPip: 'https://cdn.example.com/document-pip.js',
  });
  assert.deepEqual(scriptUrls, [
    'https://cdn.example.com/artplayer.js',
    'https://cdn.example.com/auto-thumbnail.js',
    'https://cdn.example.com/document-pip.js',
  ]);

  const pluginCalls = [];
  const plugins = createArtplayerPlugins({
    pluginAutoThumbnail: (option) => {
      pluginCalls.push(['autoThumbnail', option]);
      return { name: 'autoThumbnail', option };
    },
    pluginDocumentPip: (option) => {
      pluginCalls.push(['documentPip', option]);
      return { name: 'documentPip', option };
    },
  });
  assert.equal(plugins.length, 2);
  assert.deepEqual(plugins.map((item) => item.name), ['autoThumbnail', 'documentPip']);
  assert.deepEqual(pluginCalls, [
    ['autoThumbnail', undefined],
    ['documentPip', undefined],
  ]);

  const partialPlugins = createArtplayerPlugins({
    pluginAutoThumbnail: null,
    pluginDocumentPip: (option) => ({ name: 'documentPip', option }),
  });
  assert.equal(partialPlugins.length, 1);
  assert.equal(partialPlugins[0].name, 'documentPip');

  assert.equal(
    buildBestDownloadFileName('Sample: Title/Name', { res: '1080p', src: 'https://cdn.example.com/v.mp4' }),
    'Sample- Title-Name-1080p.mp4'
  );

  const clickEvents = {};
  const anchor = {
    tagName: 'A',
    dataset: {},
    textContent: 'Join',
    setAttribute(name, value) {
      this[name] = value;
    },
    addEventListener(type, listener) {
      clickEvents[type] = listener;
    },
  };
  let downloaded = null;
  const patchedCount = patchJoinDownloadTargets({
    source: { src: 'https://cdn.example.com/1080.mp4', res: '1080p' },
    doc: {
      querySelectorAll() {
        return [anchor];
      },
    },
    title: 'Sample',
    async onDownload(href, filename) {
      downloaded = { href, filename };
    },
  });
  assert.equal(patchedCount, 1);
  assert.equal(anchor.href, 'https://cdn.example.com/1080.mp4');
  assert.equal(anchor.download, 'Sample-1080p.mp4');
  assert.equal(anchor.textContent, 'Download 1080p');
  clickEvents.click({
    preventDefault() {},
  });
  assert.deepEqual(downloaded, {
    href: 'https://cdn.example.com/1080.mp4',
    filename: 'Sample-1080p.mp4',
  });

  const divEvents = {};
  const joinDiv = {
    tagName: 'DIV',
    dataset: {},
    textContent: 'Join',
    setAttribute(name, value) {
      this[name] = value;
    },
    addEventListener(type, listener) {
      divEvents[type] = listener;
    },
    querySelector() {
      return null;
    },
  };
  let divDownloaded = null;
  const divPatchedCount = patchJoinDownloadTargets({
    source: { src: 'https://cdn.example.com/2160.mp4', res: '2160p' },
    doc: {
      querySelectorAll() {
        return [joinDiv];
      },
    },
    title: 'Sample',
    async onDownload(href, filename) {
      divDownloaded = { href, filename };
    },
  });
  assert.equal(divPatchedCount, 1);
  assert.equal(joinDiv.textContent, 'Download 2160p');
  assert.equal(joinDiv.href, 'https://cdn.example.com/2160.mp4');
  await divEvents.click({
    preventDefault() {},
    stopPropagation() {},
  });
  assert.deepEqual(divDownloaded, {
    href: 'https://cdn.example.com/2160.mp4',
    filename: 'Sample-2160p.mp4',
  });
}

run()
  .then(() => {
    console.log('tests passed');
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
