<p align="center">
  <img src="./doc/images/ty-music.svg" width="112" alt="天依音乐图标">
</p>

<h1 align="center">天依音乐 · TY Music</h1>

<p align="center">Android 音乐播放器 · ARM64 · 非官方衍生版</p>

<p align="center">
  <a href="https://github.com/SinkAbyss/TY-Music/actions/workflows/release.yml?query=branch%3Amain">测试构建</a> ·
  <a href="https://github.com/SinkAbyss/TY-Music/releases">版本下载</a> ·
  <a href="./doc/RELEASE.md">维护指南</a> ·
  <a href="./CHANGELOG.md">更新日志</a> ·
  <a href="./LICENSE">Apache 2.0</a>
</p>

天依音乐是由 [SinkAbyss](https://github.com/SinkAbyss) 独立维护的非官方衍生版，基于 LX-N Music v1.8.88 开发。应用支持本地音乐、自定义音源和网易云音乐个人歌单。

## 主要功能

- **竖屏五分类导航** 右推式轻量抽屉切换「发现 / 网易云 / 本地音乐库 / 我的 / 设置」，搭配实时毛玻璃控件与可展开的一体变形迷你播放条。
- **网易云整合** 集中展示每日推荐、私人歌单、红心歌曲、关注歌手、收藏专辑与听歌排行，配合多音源兜底播放。
- **本地音乐库** 支持按歌曲、专辑、歌手、文件夹四维浏览与 MediaStore 增量缓存。
- **外观与播放体验** 独立明暗模式、系统动态取色与自定义取色、全局与播放页独立背景、专辑封面动态流光、四向手势播放页与单行状态栏悬浮歌词。
- **个人听歌档案与全量备份** 本机记录听歌热力图、统计与当日明细；支持覆盖设置、账号 Cookie、歌单、自定义音源与听歌档案的单文件全量本地备份与原子恢复。
- **版本更新** 在「设置 → 版本与更新」手动检查 GitHub Releases，支持按通道切换正式版与 Beta，校验 SHA-256 后由 Android 提示安装。

## 安装

日常使用请优先选择 [Releases](https://github.com/SinkAbyss/TY-Music/releases) 中的 ARM64 APK。如果页面为空，说明尚未发布正式版。

### Beta 与日常构建

Releases 标注 Pre-release 的 Beta 与正式版使用相同长期签名，包名为 `com.sinkabyss.tymusic`，按版本代码递增覆盖安装。在「设置 → 版本与更新」可以选择本次检查是否包含 Beta。

1. 登录 GitHub，打开[构建记录](https://github.com/SinkAbyss/TY-Music/actions/workflows/release.yml?query=branch%3Amain)，选择最近一次成功的 ARM64 构建。
2. 在页面下方的 Artifacts 下载 `TY-Music-arm64-test`，解压后安装 APK。压缩包内附有 SHA-256 校验文件。

Actions 日常测试包使用独立包名 `com.sinkabyss.tymusic.test`（应用名「天依音乐测试」），可与正式版共存，APK 文件名附带 7 位短提交号。构建产物保留 14 天。

> 日常测试包使用固定测试签名（`debug.keystore`），版本代码不降级时可直接覆盖更新（首次从早期随机签名测试包切换时需卸载旧测试版，卸载前可先导出全量本地备份）。正式版与测试版互不覆盖。

## 项目来源

感谢 [LX Music 移动版](https://github.com/lyswhut/lx-music-mobile)、[LX-N Music](https://github.com/Toskysun/lx-netease-music-mobile)、[ikun-music-mobile](https://github.com/ikunshare/ikun-music-mobile) 和 [LX-N-MUSIC-PLUS](https://github.com/HFPlayAI/LX-N-MUSIC-PLUS) 的开发者与贡献者。音源合并功能改编自 Plus 版。

本项目与洛天依、网易云音乐及上游项目的官方团队无隶属关系。请尊重音乐版权和第三方音源的授权条款。

[查看原版 README 和历史更新记录](./doc/README-lxn.md)
