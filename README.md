![天依音乐 · TY Music，Android 音乐播放器](./doc/images/ty-cover.webp)

<p align="center">
  <strong><a href="https://github.com/SinkAbyss/TY-Music/releases/latest">下载正式版（ARM64）</a></strong>
  &nbsp; · &nbsp; <a href="./CHANGELOG.md">更新日志</a>
</p>

**天依音乐（TY Music）** 是一款开源 Android 播放器，把手机里的音乐和网易云歌单放在一起。

## 播放页

![从悬浮播放条上滑展开封面，切歌后流光从海蓝变为晚霞色，下滑回到音乐库](./doc/images/ty-player.webp)

播放条可以悬浮在列表上，也可以铺满底部。播放页有默认、圆形和沉浸三种样式。选圆形时还能让封面随播放旋转。

主页和播放页可以分别设置壁纸，搭配毛玻璃效果或系统配色。切到其他应用时，还能在状态栏看歌词。

## 歌单与听歌档案

竖屏时，在一级页面右滑打开侧栏，可以在「发现」「网易云」「音乐库」「我的」和「设置」之间切换。

![网易云歌单分为自己创建和收藏的两组。听歌日历用颜色深浅标记每天的听歌时长](./doc/images/ty-library.webp)

- **网易云**　登录后可以查看每日推荐、红心歌曲、歌单、关注的歌手、收藏的专辑和听歌排行。
- **本地音乐**　按歌曲、专辑、歌手或文件夹浏览本地收藏，也可以新建歌单。
- **音源**　支持导入自定义音源，也可以合并多个音源使用。
- **听歌档案**　播放记录保存在本机。除了月度总结和年度总结，还可以打开「那年今日」，重听往年这一天听过的歌。

<sub>以上为界面和动效示意，封面、曲目与听歌记录均为演示素材。</sub>

## 安装与更新

适用于 ARM64 架构的 Android 设备。在 [最新正式版](https://github.com/SinkAbyss/TY-Music/releases/latest) 的 **Assets** 中下载以 `arm64-v8a.apk` 结尾的安装包。已安装正式版的用户可以在「设置 → 版本与更新」检查新版。应用会校验安装包的 SHA-256，校验通过后再交给系统安装。

升级或换机前，建议导出全量本地备份。备份包含设置、歌单、听歌档案、自定义音源和账号登录信息，请妥善保管。

<details>
<summary>Beta 版与日常测试包</summary>

**Beta 版**在 [Releases](https://github.com/SinkAbyss/TY-Music/releases) 中标记为 Pre-release，与正式版共用包名和签名。可以在「设置 → 版本与更新」选择本次检查是否包含 Beta。覆盖安装时，新版的版本代码须高于已安装版本。

**日常测试包**名为「天依音乐测试」（`com.sinkabyss.tymusic.test`），使用独立测试签名，可与正式版共存。版本名末尾的 7 位提交号可用于定位构建。

1. 登录 GitHub，打开 [main 分支的构建记录](https://github.com/SinkAbyss/TY-Music/actions/workflows/release.yml?query=branch%3Amain)。
2. 选择最近一次成功的构建，在 **Artifacts** 中下载 `TY-Music-arm64-test`，解压后安装 APK。压缩包内附有 SHA-256 校验文件，构建产物保留 14 天。

使用固定测试签名的新包可以覆盖更新。首次从早期随机签名的测试包切换时，先导出备份，再卸载旧测试包。请保留日常使用的正式版。

</details>

## 项目来源

天依音乐是 [SinkAbyss](https://github.com/SinkAbyss) 基于 [LX-N Music](https://github.com/Toskysun/lx-netease-music-mobile) v1.8.88 独立维护的非官方衍生版。

感谢 LX-N Music、[LX Music 移动版](https://github.com/lyswhut/lx-music-mobile)、[ikun-music-mobile](https://github.com/ikunshare/ikun-music-mobile) 和 [LX-N-MUSIC-PLUS](https://github.com/HFPlayAI/LX-N-MUSIC-PLUS) 的开发者与贡献者。音源合并功能改编自 Plus 版。

本项目与洛天依、网易云音乐及上游项目的官方团队无隶属关系。请尊重音乐版权和第三方音源的授权条款。

[维护指南](./doc/RELEASE.md) · [Apache 2.0 许可证](./LICENSE) · [原版 README 和历史更新记录](./doc/README-lxn.md)
