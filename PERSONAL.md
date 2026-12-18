# LX-N Personal · 测试版 2

此分支是个人实验版，基于 [souvenp/lx-netease-music-mobile 1.8.88](https://github.com/souvenp/lx-netease-music-mobile/tree/2048457635a57a5ec1bf437bff827859c9ebef3c)。保留 N 版界面。安装包标识为 `com.lxnetease.music.mobile.personal`，与原版数据独立，启动和首次同意协议时不检查上游更新。

## 手机上怎么试

保留原版，打开 LX-N Personal，先在设置里登录网易云。不要把 Cookie、登录二维码或带凭据的备份发给别人。导入旧设置可能覆盖新的默认值。

1. 首次打开「我的歌单」，检查歌单是否在登录后自动出现。空白可下拉重试。换账号时确认旧歌单不会再出现。
2. 在「基本设置」选择网易云听歌记录的上报时机。默认累计到曲长一半或 120 秒时上报一次。勾选延迟后，从下一首起在切歌、停止或结束时按累计的播放进度上报，门槛不变。强制结束应用可能丢失未提交记录。此值不等于墙钟时间，缓冲、倍速和后台调度都可能影响计数。仅适用于带网易云歌曲 ID 的网易云条目，服务端是否接收、如何统计以网易云为准。
3. 首次安装默认关闭歌词简转繁，原歌词本身为繁体时会保留。
4. 在「基本设置」导入可信的自定义音源，选好播放音质后点「合并优质源」。会依次运行脚本并向各自服务发请求，可能中断播放。每个平台独立选首个在时间阈值内返回播放链接的源。未达标时回退到首个声明支持该平台的源，无支持则标记不支持。不验证音频实际码率。合并结果内嵌所用脚本，不要随意分享。更换脚本或目标音质后重新合并。「还原」需要原源仍在列表中。
5. 评论和回复会产生真实公开内容，只在自己确实想发时测试。如提示结果未知，请先看最新评论，避免重复发送。失败保留草稿，不自动重发。可提供脱敏后的 HTTP 状态和网易云错误码。

## 构建和检查

- 在干净的检出目录使用 Node 18、JDK 17、Android SDK 35、Build Tools 35.0.0 和 NDK 26.1.10909125。执行 `npm ci`，不要跳过安装脚本。两组离线测试分别执行 `node tests/personal-comments.cjs`、`node tests/personal-core.cjs`。
- 使用 `.github/workflows/release.yml` 构建，触发方式为推送 lx-personal 分支或在工作流位于默认分支时手动运行。工作流只上传测试产物，不创建 Release。公开仓库的 Actions 产物可被他人下载。每次临时生成测试签名，不适合连续覆盖升级。安装不同签名的新版前先备份个人版数据，不必卸载原版。
- 自行长期维护时可在本地通过 Gradle 属性配置自己的固定签名，参数见 android/app/build.gradle，不提交密钥、密码及 keystore.properties。然后在 android 目录执行 `DISABLE_SVG=1 bash gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a`。
- 未做真机、真实评论提交或年度报告验证。离线模拟测试不代表线上接口可用。

## 来源与修改

音源合并设置、合并脚本生成器和探测曲目改编自 [HFPlayAI/LX-N-MUSIC-PLUS](https://github.com/HFPlayAI/LX-N-MUSIC-PLUS/tree/1ae1850070f0957542cdbb977d24333985ead91f)，沿用 Apache-2.0 许可证。修改涉及 src/core/mergeSource 及 Basic/MergeSources.tsx，增加失败恢复、按原 ID 保护脚本、兼容不同注册写法并排除未注册的平台。保留上游 LICENSE。个人版没有额外捆绑该项目的第三方音源。
