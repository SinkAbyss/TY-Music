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
| 首页与侧边栏 | `config/constant.ts`、`screens/Home/navOrder.ts` | 一级与网易云子菜单、隐藏项、横竖屏和滑动顺序 |
| 设置 | `screens/Home/Views/Setting/Main.tsx`、同目录的 `index.tsx` | 分类注册、返回行为、`config/defaultSetting.ts` 和 `config/migrateSetting.ts` |
| 网易云 | `core/wyAccount.ts`、`core/wySession.ts`、`utils/musicSdk/wy/` | 切换账号时的旧请求、登录失效、`screens/Comment/` 中的发送状态 |
| 播放与音源 | `core/player/`、`core/mergeSource/`、`core/userApi.ts` | 切歌、暂停、拖动、后台播放、合并失败后的原音源 |
| 备份与同步 | `screens/Home/Views/Setting/settings/Backup/actions.ts`、`core/sync/syncHelpers.ts` | 旧格式、覆盖范围、凭据过滤及自定义音源脚本 |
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

## 构建与发布边界

- 仅在任务授权范围内推送、触发工作流或发布。测试构建手动运行 `TY Music ARM64` 时留空 `release_tag`。向 `main` 推送前核对工作流中 `RELEASE_TAG` 的取值条件。推送 `v*` 标签或填写发布标签可能直接公开发布。仅改 `*.md` 或 `doc/` 下文件时，当前 `main` 推送规则跳过构建。
- 测试包与发布包共用包名，测试包每次使用临时签名。切勿以卸载用户日用版本作为默认测试步骤。验证覆盖升级时，核对新旧 APK 的签名证书指纹、包名及版本代码。
- 只有明确要求发布时才按[维护指南](doc/RELEASE.md)同步版本、递增 `versionCode`、更新日志并核对目标提交。Beta 与正式版沿用同一发布密钥。不得擅自重建或替换密钥，不得用正式标签试跑。
