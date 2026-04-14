# AGENTS.md

## 仓库定位

- 这是一个 Tampermonkey 脚本合集，不是常规 Node 包或前端工程。
- 当前按“脚本子目录”组织；每个脚本目录通常同时包含一个 `*.user.js` 和一个对应的 `*.test.js`。

## 先看哪里

- 先读根目录 `README.md`，它是当前最明确的总入口和命令来源。
- `docs/superpowers/` 里的内容是设计/计划资料，可用于理解意图，但不能替代源码和 README。
- 真正的运行入口是各脚本自己的 `.user.js` 文件。

## 已验证的本地命令

- 不要假设存在 `npm`、`pnpm`、`yarn`、`build`、`lint`、`typecheck` 或统一 `test` 命令；仓库里目前没有对应配置。
- 当前已验证可运行的测试命令：
  - `node "javhd-full-video/JAVHD Full Video-1.0.0.test.js"`
  - `node "linuxdo-attachment-filename/attachment-filename-linuxdo.test.js"`
- 做改动时，优先只跑受影响脚本对应的单个测试文件。

## 改动约定

- 修改 `.user.js` 时，同时检查 userscript header 是否仍然准确，尤其是 `@match`、`@grant`、`@connect`、`@run-at`、`@require`、`@version`。
- 这个仓库的 `.user.js` 不只是运行文件，也兼作可测试模块；如需保留 Node 测试能力，不要破坏文件末尾的 `module.exports` 导出。
- 不要引入对不存在的构建产物、共享 `src/` 目录或统一公共工具层的假设；当前脚本基本是各目录独立维护。

## 验证习惯

- 仓库内现有设计/计划文档体现出的习惯是：先补或更新针对性测试，再实现，再重跑同一条测试命令确认通过。
- 对运行时集成类改动（如 Tampermonkey 行为、页面注入、外部脚本加载），除了 Node 测试，还应补一次手工验证。

## 当前结构速记

- `javhd-full-video/`：JAVHD 脚本与对应 Node 测试。
- `linuxdo-attachment-filename/`：Linux.do 附件文件名脚本与对应 Node 测试。
- `docs/superpowers/`：agent 设计与计划文档，不是运行入口。
