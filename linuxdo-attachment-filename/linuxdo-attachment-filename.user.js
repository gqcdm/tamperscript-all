// ==UserScript==
// @name         linux.do 附件按原始文件名下载
// @name:zh-CN   linux.do 附件恢复原始文件名下载
// @namespace    https://linux.do/
// @version      1.0.0
// @description  解决 linux.do 下载附件文件名变成哈希乱码的问题，强制使用页面显示的原始文件名下载
// @author       果氢
// @match        https://linux.do/t/topic/*
//@icon       https://linux.do/uploads/default/original/3X/9/d/9dd49731091ce8656e94433a26a3ef36062b3994.png
// @connect      linux.do
// @connect      *.linux.do
// @grant        GM_download
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';

  function getDisplayedFilename(anchor) {
    if (!anchor || typeof anchor.textContent !== 'string') {
      return '';
    }

    return anchor.textContent.trim();
  }

  function shouldHandleAttachmentClick(pageUrl, href, className) {
    if (!pageUrl.startsWith('https://linux.do/t/topic/')) {
      return false;
    }

    if (typeof className !== 'string' || !className.split(/\s+/).includes('attachment')) {
      return false;
    }

    if (typeof href !== 'string' || !href.startsWith('/uploads/')) {
      return false;
    }

    return true;
  }

  function shouldIgnoreClickEvent(event) {
    if (event.defaultPrevented || event.button !== 0) {
      return true;
    }

    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return true;
    }

    return false;
  }

  function buildDownloadRequest(origin, href, filename) {
    return {
      url: new URL(href, origin).toString(),
      name: filename,
    };
  }

  function downloadWithDisplayedName(anchor) {
    const displayedFilename = getDisplayedFilename(anchor);
    if (!displayedFilename) {
      return;
    }

    const request = buildDownloadRequest(
      window.location.origin,
      anchor.getAttribute('href') || '',
      displayedFilename
    );

    if (typeof GM_download === 'function') {
      GM_download({
        url: request.url,
        name: request.name,
        saveAs: false,
        onerror(error) {
          console.error('[linux.do attachment filename]', error);
          window.location.assign(anchor.href);
        },
      });
      return;
    }

    const downloadLink = document.createElement('a');
    downloadLink.href = request.url;
    downloadLink.download = request.name;
    downloadLink.rel = 'noopener';
    downloadLink.style.display = 'none';
    document.body.appendChild(downloadLink);
    downloadLink.click();
    downloadLink.remove();
  }

  if (typeof document !== 'undefined' && typeof window !== 'undefined') {
    document.addEventListener(
      'click',
      (event) => {
        if (shouldIgnoreClickEvent(event)) {
          return;
        }

        const anchor = event.target instanceof Element
          ? event.target.closest('a.attachment')
          : null;

        if (!anchor) {
          return;
        }

        const href = anchor.getAttribute('href') || '';
        const className = anchor.getAttribute('class') || '';

        if (!shouldHandleAttachmentClick(window.location.href, href, className)) {
          return;
        }

        event.preventDefault();
        event.stopPropagation();
        if (typeof event.stopImmediatePropagation === 'function') {
          event.stopImmediatePropagation();
        }

        downloadWithDisplayedName(anchor);
      },
      true
    );
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      buildDownloadRequest,
      getDisplayedFilename,
      shouldIgnoreClickEvent,
      shouldHandleAttachmentClick,
    };
  }
})();
