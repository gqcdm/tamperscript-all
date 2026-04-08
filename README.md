# tamperscript-all

这是一个由 [@gqcdm](https://github.com/gqcdm) 维护的 Tampermonkey 脚本合集。

## 脚本列表

### 1）JAVHD Full Video Auto Inline
- 路径：`javhd-full-video/JAVHD Full Video-1.0.0.user.js`
- 功能：
  - 强制请求完整视频源（`is_trailer=0`）
  - 自动选择最高画质
  - 以内嵌播放器替换原播放器
  - 将 `.video-info__join` 按钮改为最高画质直下
- 匹配：`*://*.javhd.*/*`

### 2）Linux.do 附件文件名优化
- 路径：`linuxdo-attachment-filename/linuxdo-attachment-filename.user.js`
- 功能：
  - 优化 Linux.do 页面中的附件文件名处理

## 本地测试

可使用 Node 运行测试：

```bash
node "javhd-full-video/JAVHD Full Video-1.0.0.test.js"
node "linuxdo-attachment-filename/attachment-filename-linuxdo.test.js"
```

## 安装方式

1. 浏览器安装 Tampermonkey。
2. 打开本仓库中的 `.user.js` 文件。
3. 复制到 Tampermonkey 并保存。

## 许可证

本仓库遵循 [`LICENSE`](./LICENSE) 中的许可条款。
