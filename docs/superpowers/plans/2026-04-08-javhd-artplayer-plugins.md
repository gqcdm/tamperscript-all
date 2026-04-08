# JAVHD ArtPlayer Plugins Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add official ArtPlayer auto-thumbnail and document-pip plugins to the userscript while keeping gesture control lightweight and optional.

**Architecture:** Introduce small helper functions for plugin script URL resolution and plugin factory assembly, then consume them in the existing ArtPlayer initialization path. Preserve current playback behavior by treating plugin support as optional capability.

**Tech Stack:** Tampermonkey userscript, ArtPlayer CDN runtime, Node assert-based unit tests.

---

### Task 1: Add helper coverage first

**Files:**
- Modify: `javhd-full-video/JAVHD Full Video-1.0.0.test.js`
- Test: `javhd-full-video/JAVHD Full Video-1.0.0.test.js`

- [ ] Step 1: Write failing tests for script URL and plugin factory helpers.
- [ ] Step 2: Run `node 'javhd-full-video/JAVHD Full Video-1.0.0.test.js'` and confirm failure.
- [ ] Step 3: Implement the minimal helper functions in the userscript.
- [ ] Step 4: Run `node 'javhd-full-video/JAVHD Full Video-1.0.0.test.js'` and confirm pass.

### Task 2: Wire runtime plugin loading

**Files:**
- Modify: `javhd-full-video/JAVHD Full Video-1.0.0.user.js`
- Test: `javhd-full-video/JAVHD Full Video-1.0.0.test.js`

- [ ] Step 1: Update ArtPlayer init to load plugin scripts before player creation.
- [ ] Step 2: Register available plugin factories through `plugins`.
- [ ] Step 3: Gate custom touch gestures behind config and keep failures non-blocking.
- [ ] Step 4: Re-run `node 'javhd-full-video/JAVHD Full Video-1.0.0.test.js'`.
