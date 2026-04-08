# tamperscript-all

A collection of Tampermonkey userscripts maintained by [@gqcdm](https://github.com/gqcdm).

## Scripts

### 1) JAVHD Full Video Auto Inline
- Path: `javhd-full-video/JAVHD Full Video-1.0.0.user.js`
- Purpose:
  - Force full-source API fetch (`is_trailer=0`)
  - Auto-pick highest quality source
  - Replace inline player with full video playback
  - Patch `.video-info__join` into direct best-quality download flow
- Match: `*://*.javhd.*/*`

### 2) Linux.do Attachment Filename
- Path: `linuxdo-attachment-filename/linuxdo-attachment-filename.user.js`
- Purpose:
  - Improve attachment filename handling on Linux.do pages

## Local Tests

Run Node-based tests:

```bash
node "javhd-full-video/JAVHD Full Video-1.0.0.test.js"
node "linuxdo-attachment-filename/attachment-filename-linuxdo.test.js"
```

## Install

1. Install Tampermonkey in your browser.
2. Open one `.user.js` file from this repo.
3. Copy-paste into Tampermonkey and save.

## License

This repository is licensed under the terms in [`LICENSE`](./LICENSE).
