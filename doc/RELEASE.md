# 天依音乐维护指南

主分支为 `main`。从主分支创建短期功能分支，验证后合入本仓库。上游代码基线见 [更新日志](../CHANGELOG.md)，请勿使用 Sync fork 覆盖个人版。

## 测试构建

向 `main` 或 `feat/**` 推送代码，或在 Actions 手动运行 `TY Music ARM64` 并留空 `release_tag`。仅修改 `**/*.md` 或 `doc/**` 时跳过构建。测试 APK 启用独立共存包名 `com.sinkabyss.tymusic.test`（应用名「天依音乐测试」），使用仓库固定 `android/app/debug.keystore` 签名，可与正式版共存；CI 会自动为测试包生成带 7 位短提交号的 `versionName`（`<version>-<short_sha>`，文件名同步带短提交号）及按构建序号递增的 `versionCode`（`(versionCode + GITHUB_RUN_NUMBER) * 1000 + 3`），便于安装弹窗直接确认更新并覆盖升级（首次从早期随机签名测试包切换时需卸载旧测试版一次）。正式版与 Beta 发布仍严格使用 `package.json` 的版本与 `versionCode`。

## 首次配置正式签名

在可信的本地终端使用 JDK 17、OpenSSL 和 GitHub CLI，以仓库所有者登录 gh 后，在项目根目录运行一次：

```bash
bash scripts/setup-signing.sh
```

脚本使用别名 `ty-music`，将 PKCS12 和随机密码分别写入 Actions Secrets 的 `TY_KEYSTORE_BASE64`、`TY_KEYSTORE_PASSWORD`，将证书 SHA-256 小写十六进制写入 Actions Variables 的 `TY_CERT_SHA256`。密钥不进入 Git。请将 `~/.ty-music-signing` 加密离线备份，并妥善保存密码。不要将私钥或密码贴到聊天、Issue 或构建日志。

如脚本上传中断，保留该目录，用同一份备份补录缺少的项。不可重新生成替代已发布密钥。仅向可信维护者授予仓库写权限，尤其要审核工作流变更。

## 发布

Beta 使用 `1.1.0-beta.1` 格式，标签前加 `v`。每次发布（包括 Beta）都要递增 versionCode。Beta 走独立签名任务，标记为 Pre-release，不替换正式版 Latest。

1. 在 main 更新 package.json 和 package-lock.json 的版本，递增 versionCode，在 CHANGELOG.md 添加对应的二级标题和更新内容。
2. 等待 main 测试构建通过，真机验证。核对签名配置和拟发布提交。
3. 在 Actions → TY Music ARM64 → Run workflow 选择 `main`，输入与版本完全匹配的 `release_tag`（如 `v1.0.1`），确认后运行，签名通过后会自动创建标签并公开发布。也可直接为该提交推送版本标签。推送标签将公开发布，不要用正式标签做测试。
4. 工作流校验标签、版本、更新日志和分支历史，构建 ARM64 APK。独立的签名任务校验指纹，随后上传正式 APK 和 SHA256SUMS.txt 至 Releases。缺少签名配置时不会发布。
5. 下载 Release 附件，使用 `sha256sum -c SHA256SUMS.txt` 和 `apksigner verify --print-certs` 核对完整性与签名。已发布的版本请勿替换文件，修复后递增版本。

应用手动检查更新。Beta 默认同时检查预发布和正式版，可在当前页面切换通道。同一版本的正式版高于 Beta。
