const assert = require('node:assert/strict');

const {
  getDisplayedFilename,
  shouldHandleAttachmentClick,
  buildDownloadRequest,
  shouldIgnoreClickEvent,
} = require('./linuxdo-attachment-filename.user.js');

function run() {
  assert.equal(
    getDisplayedFilename({
      textContent: '  JAVHD Full Video PoC (Authorized Testing)-1.2.0.user.zip  ',
    }),
    'JAVHD Full Video PoC (Authorized Testing)-1.2.0.user.zip'
  );

  assert.equal(
    shouldHandleAttachmentClick(
      'https://linux.do/t/topic/123',
      '/uploads/short-url/xb5fmyQfLovPE37esaJAQrql4Qu.zip',
      'attachment'
    ),
    true
  );

  assert.equal(
    shouldHandleAttachmentClick(
      'https://linux.do/t/topic/123',
      '/latest',
      'attachment'
    ),
    false
  );

  assert.deepEqual(
    buildDownloadRequest(
      'https://linux.do',
      '/uploads/short-url/xb5fmyQfLovPE37esaJAQrql4Qu.zip',
      'JAVHD Full Video PoC (Authorized Testing)-1.2.0.user.zip'
    ),
    {
      url: 'https://linux.do/uploads/short-url/xb5fmyQfLovPE37esaJAQrql4Qu.zip',
      name: 'JAVHD Full Video PoC (Authorized Testing)-1.2.0.user.zip',
    }
  );

  assert.equal(
    shouldIgnoreClickEvent({
      defaultPrevented: false,
      button: 0,
      metaKey: false,
      ctrlKey: false,
      shiftKey: false,
      altKey: false,
    }),
    false
  );

  assert.equal(
    shouldIgnoreClickEvent({
      defaultPrevented: false,
      button: 1,
      metaKey: false,
      ctrlKey: false,
      shiftKey: false,
      altKey: false,
    }),
    true
  );
}

run();
console.log('tests passed');
