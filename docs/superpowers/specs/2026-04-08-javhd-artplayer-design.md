# JAVHD ArtPlayer Plugins Design

**Topic:** Add official ArtPlayer plugins and prefer native capabilities in `javhd-full-video/JAVHD Full Video-1.0.0.user.js`

## Goal

Enhance the existing ArtPlayer integration by loading and registering official `artplayer-plugin-auto-thumbnail` and `artplayer-plugin-document-pip`, while keeping gesture control lightweight and preferring native ArtPlayer/player behavior when possible.

## Decisions

1. Keep the current ArtPlayer-based playback path.
2. Load official plugin scripts from jsDelivr only when ArtPlayer mode is enabled.
3. Register plugins through ArtPlayer's `plugins` option when the plugin globals are available.
4. Keep the existing custom touch gestures as a lightweight fallback layer, gated by config.
5. Plugin load/init failures must not block playback.

## Scope

- Modify `javhd-full-video/JAVHD Full Video-1.0.0.user.js`
- Modify `javhd-full-video/JAVHD Full Video-1.0.0.test.js`

## Non-Goals

- Building a new gesture framework
- Adding extra UI beyond existing controls/plugin UI
- Generating external thumbnail assets manually

## Verification

- Unit tests for helper logic
- Manual resilience via guarded runtime plugin initialization
