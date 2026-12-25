# 天依音乐开发约定

本文件适用于整个仓库。默认用简体中文沟通，先说明结果，区分实测、推断和待验证项。
近期任务见[开发路线图](doc/ROADMAP.md)。只执行本次委托的范围，路线图中的候选项不代表已授权开发或发布。

## 开始前

1. 在仓库根目录运行 `git status -sb`、`git log -1 --oneline`、`git remote -v`。确认分支、未提交修改和目标仓库 `SinkAbyss/TY-Music`。遇到已有改动先看相关 diff，保留用户的工作。
2. 读 [README](README.md)、[更新日志](CHANGELOG.md) 的相关部分和将要修改的代码、测试。当前维护流程看[维护指南](doc/RELEASE.md)与 [Actions 工作流](.github/workflows/release.yml)。`PERSONAL.md` 和 `doc/README-lxn.md` 记录早期版本，包名、入口及发布步骤可能已变。
3. 日常功能从 `main` 建短期分支。已有任务分支优先沿用。不要擅自切走有修改的分支、强推或重写历史。不要用 `npm run clear:full` 清理环境，它会执行 `git clean -fdx`，可能删除本地工具和未跟踪文件。

## 从哪里改

应用从 `index.js` 进入 `src/app.ts`。路径别名 `@/` 指向 `src/`。下表路径均相对 `src/`。

| 任务 | 优先阅读 | 修改时一起核对 |
| --- | --- | --- |
| 首页与导航 | `config/constant.ts`、`screens/Home/tabs.ts`、`screens/Home/Vertical/PushDrawer.tsx`、`screens/Home/Tabs/` | 竖屏五分类右推抽屉、顶部搜索、启动默认页、返回目标与横竖屏切换 |
| 外观与主题 | `screens/Home/Views/Setting/settings/Theme/`、`core/init/theme.ts`、`core/theme.ts`、`theme/themes/index.ts`、`store/theme/` | 抽屉明暗切换、全局背景（默认/自定义图片）、播放页 `screens/PlayDetail/Vertical/components/CoverBackdrop.tsx`（浅色/深色/跟随界面流光与壁纸）、旧设置迁移和备份恢复 |
| 竖屏迷你播放条 | `screens/Home/Vertical/MorphingPlayerSheet.tsx`、`screens/Home/Vertical/playerOverlay.ts`、`screens/PlayDetail/coverGeometry.ts` | 首页展开与收起手势、封面位置、系统手势区和 `screens/Home/Tabs/TabContainer.tsx` 的列表底部留白 |
| 设置 | `screens/Home/Views/Setting/Main.tsx`、同目录的 `index.tsx` | 分类注册（同步入口已隐藏）、逐级返回行为、`config/defaultSetting.ts` 和 `config/migrateSetting.ts` |
| 网易云 | `core/wyAccount.ts`、`core/wySession.ts`、`utils/musicSdk/wy/` | 切换账号时的旧请求、登录失效、`screens/Comment/` 中的发送状态 |
| 播放与听歌档案 | `core/player/`（含 `listeningLog.ts`）、`core/mergeSource/`、`core/userApi.ts` | 切歌、暂停、拖动、倍速、后台播放、单曲循环、长期听歌日志分片及合并失败后的原音源 |
| 备份与同步 | `screens/Home/Views/Setting/settings/Backup/actions.ts`、`core/sync/syncHelpers.ts` | 旧格式、长期听歌档案前置校验与原子恢复（不耦合 WebDAV）、凭据过滤及自定义音源脚本 |
| 检查更新 | `screens/Home/Views/Setting/settings/Version.tsx`、`utils/tyRelease.js`、`utils/version.js` | 正式版与 Beta 的选择、下载校验、失败时禁止安装 |

## 实现原则

- 天依音乐是独立维护的 React Native Android 应用。保留包名 `com.sinkabyss.tymusic`、独立版本号和现有数据兼容性。同步上游时以 [CHANGELOG](CHANGELOG.md) 记录的 LX-N 基线为起点，逐项比较差异，记录来源版本和提交，避免整仓覆盖。
- 优先复用 `src/components/`、`src/store/`、`src/core/` 和现有主题、语言机制。新增界面文案检查 `src/lang/` 下简中、繁中、英文资源。新增持久化字段同时核对类型、默认值、旧数据和备份处理。
- 遵循所在模块和 [.editorconfig](.editorconfig)、[Prettier 配置](.prettierrc.js)。只格式化本次改动。依赖修补沿用根目录 `postinstall` 脚本，避免手改 `node_modules` 后丢失。
- 离线测试使用合成数据和模拟接口。真实评论、回复、红心写入或覆盖个人数据需有对应授权。HTTP 200 不能证明业务成功，发送结果未知时避免自动重发。日志、测试样本、截图和提交中不得包含 Cookie、令牌、密钥、密码或私人备份。

## 本地开发与验证

本地负责 JS/TS 开发和测试，ARM64 APK 交给 GitHub Actions。按 [.nvmrc](.nvmrc) 选择 Node 18，使用 npm 和现有锁文件。首次检出或依赖变化时运行 `npm ci`，保留安装脚本。使用已有环境前先检查依赖，避免无端重装。

Windows 工作区如有未纳入 Git 的 `TY-Dev.cmd`，可用 `.\TY-Dev.cmd test` 跑全部离线测试、`.\TY-Dev.cmd bundle` 打包、`.\TY-Dev.cmd start` 启动 Metro。其他环境在根目录用以下命令。

```sh
node tests/personal-comments.cjs
node tests/personal-core.cjs
node tests/sidebar.cjs
node tests/releases.cjs
```

- 文档改动检查相对链接、命令、路径和 `git diff --check`，新文件另查空白。无需为纯文档改动构建 APK。
- 代码改动先跑相关测试，交付前尽量跑完以上四组。修复缺陷时补可复现的回归用例。若新增独立测试文件，同步检查工作流中的显式测试列表。
- 改动界面、导入关系、资源或依赖后再验证 Metro。无本机脚本时先创建仓库外的空目录，将下方两处 `OUT` 换成该目录路径。

```sh
node node_modules/react-native/cli.js bundle --platform android --dev false --entry-file index.js --bundle-output "OUT/index.android.bundle" --assets-dest "OUT"
```

离线测试、Metro 打包、Actions 编译和真机验证分别报告。交付时说明改动、实际运行的检查、失败或未测部分。真机相关问题给出设备条件、操作步骤和预期结果。

## 推送前审查与 CI 协作

- **主控与开发分工**：默认由 **Gemini（`antigravity`）担任主控与规划**，负责需求澄清、方案拆解、撰写结构化任务单、二审把关与交付汇报；由 **GPT（Codex，通过 `agent-cast` 调用）负责代码开发**。涉及目录隔离的派活场景下，子助手在项目目录内执行代码开发与四组离线测试，仓库外目录的 Metro release 打包由主控在验收阶段统一执行。
- **固定两轮审查上限（杜绝无休止审核与修补）**：
  1. **一审（独立 GPT）**：开发完成并通过离线测试与 Metro 打包后，启动一个**全新独立的 GPT 会话**做一次只读审查，汇总确切问题交由开发侧一次性返工修复并重新验证。
  2. **二审（主控 Gemini）**：主控亲自复核 `git diff` 与验证结果，若有明确问题执行最后一轮收尾修复并重验；通过后直接进入提交与推包，不再开启第三轮及以后的循环审查。
- 按用户授权提交并推送后，用提交 SHA 通过 `gh` 定位 `TY Music ARM64` 运行并持续监测；失败时拉取 `--log-failed` 日志定位修复；成功后核对产物类型与签名属性，汇报提交、构建链接、下载方式及待验证项。
- 本地下载的产物统一分目录保存至已忽略的 `/artifacts/`（日常测试包）与 `/release/`（长期签名发布包），避免混装或误提交；仅在明确授权真机安装时执行 `adb`。

## 构建与发布边界

- 仅在任务授权范围内推送、触发工作流或发布。测试构建向 `feat/**` 或 `main` 推送代码，或手动运行 `TY Music ARM64` 并留空 `release_tag`。向 `main` 推送前核对工作流中 `RELEASE_TAG` 的取值条件；推送 `v*` 标签或填写发布标签可能直接公开发布。仅改 `**/*.md` 或 `doc/**` 下文件时，分支推送跳过构建。
- 测试构建启用独立共存包名 `com.sinkabyss.tymusic.test`（应用名「天依音乐测试」），并使用仓库固定 `android/app/debug.keystore` 签名，可与正式版 `com.sinkabyss.tymusic` 并存；CI 会自动为测试包写入带 7 位短提交号的 `versionName`（`<version>-<short_sha>`，文件名同步带短提交号）及按构建号严格递增的 `versionCode`（`(versionCode + GITHUB_RUN_NUMBER) * 1000 + 3`），测试包之间可直接覆盖更新并直观识别新版本（仅首次从旧随机签名测试包切换时需卸载旧测试版，切勿误删日用正式版）。正式版与 Beta 发布仍严格使用 `package.json` 的版本号与 `versionCode`；验证正式版覆盖升级时，核对新旧 APK 的签名证书指纹、包名及版本代码。
- 只有明确要求发布时才按[维护指南](doc/RELEASE.md)同步版本、递增 `versionCode`、更新日志并核对目标提交。Beta 与正式版沿用同一发布密钥。不得擅自重建或替换密钥，不得用正式标签试跑。
