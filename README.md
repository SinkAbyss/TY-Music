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

- **版本信息** 手动检查 GitHub Releases，校验正式版安装包后由 Android 提示安装。

- **我的网易云** 集中展示每日推荐、听歌排行、关注的歌手、收藏的专辑和我的歌单。
- **听歌排行** 可切换最近一周和所有时间，支持下拉刷新和播放全部。播放次数以接口返回结果为准。
- **分类设置** 竖屏点分类查看选项，返回后可继续选择。横屏在左侧切换分类。网易云登录与听歌记录在「网易云音乐」，自定义源和合并在「音源管理」。v1.0.1 正式版的这些选项仍在「基本设置」。
- **侧边栏管理** 在「设置 → 外观与侧边栏」中调整一级菜单和网易云子菜单的顺序，隐藏不常用的栏目。横竖屏共用布局，主页滑动顺序随之调整。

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
