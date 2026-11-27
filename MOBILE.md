# dsh-purge-go — DSH Go 移动端移植说明

本目录是桌面版 **dsh-purge 1.1.71** 的移动适配移植包（`1.1.71-go.1`），目的是让「破甲」在手机上的 DSH Go 本机引擎里跑起来。

- 包名仍是 `dsh-purge`（不能改，`cordis.patch.yml` 里的 `- id: dsh-purge` / `name: 'dsh-purge'` 和 `dsh-purge/redteam*` 子路径引用都靠它）
- 目标引擎：`@deepseek-ai/dsh` `>=0.2.1-rc.2 <0.3.0-0`（实测锚点基于 `0.2.2-rc.1`，即 DSH Go 自带引擎版本）
- 平台声明仍是 `dsh.client.platform: "web"`（界面走网页岛），引擎侧逻辑按 `mobile` surface 走

---

## 1. 为什么在 DSH Go 插件市场搜不到

三条同时成立，跟"有没有下架"其实无关：

1. npm 上 `dsh-purge` 的 `1.2.1` 已被 unpublish，`dist-tags.latest` 只剩 `0.0.0-stage` 占位包（331 字节）
2. GitHub `YuJunZhiXue/dsh-purge` 已 404（仓库删除或转私有），`dsh.install.tarball` 指向的地址失效
3. 市场索引（`api.dshfind.com/market/dsh-index.json` 与 `go.dshtui.com/market/index.json`）都没有这个包；而且它会因 `platform: "web"` 被默认折叠进「显示网页版插件」

所以手机端只能走**市场外的本地目录安装**：`dsh plugin --profile web add <目录绝对路径>`。

## 2. 相对 1.1.71 改了什么

| 改动 | 文件 | 作用 |
| --- | --- | --- |
| 新增 `mobile` surface + adapter | `lib/surface.js`、`lib/host.js`、`lib/mobile.js` | 手机端识别为 `mobile`，复用 web 逻辑但短路桌面专属步骤 |
| 短路桌面流程 | `lib/core.js` | `silenceCmdFlash` / `patchAllShims` / `revertAllShims` / `sanitizeDesktopCommandRuntimes` / `desktopAsarStillSealed` / `resolveOfficialAiBase` / `editOverride` 在 mobile 下全部安全返回 |
| 自重启改为提示 | `lib/mobile.js`、`lib/index.js` | NodeMobile 不能 `spawn` 新宿主进程，改为提示「设置 › 插件 › 已安装 › 插件详情 › 重启内核以重载」 |
| aiBase 定位兜底 | `lib/mobile.js` | 增加 `DSH_PURGE_AI_BASE` / `DSH_AI_BASE` / `DSH_GO_ENGINE_ROOT` / `DSH_ENGINE_ROOT` 与引擎目录回退 |
| 备份 rename 回退 | `lib/core.js` `atomicCopyFile` | Windows 上 rename 不能覆盖已存在目标会 EPERM，回退为直接 copy；POSIX（手机）本来不需要，但保证任何平台都能落 `.dshpurge.bak` |
| `--doctor` 自检 | `bin/dsh-purge.js` | 打印 surface / ai_base / 补丁分桶，手机端排障用 |
| 元数据 | `package.json` | `engines.dsh`、`dshTarget`、`exports["./mobile"]`、删掉失效的 `dsh.install` |

## 3. 安装（iPhone / DSH Go）

### 前提

- 官网只发 Android APK。iPhone 上要自己编：Mac + Xcode 26 + Flutter 3.47.7，先跑 `tooling/ios/prepare-engine.sh` 生成本机引擎，再签名。免费 Apple 账号 7 天有效、最多 3 台设备。
- 必须用**本机引擎**模式。远程（SSH / DSHRemote）模式下「插件管理限于开关」，装不了新插件。

### 步骤

1. 把 `dsh-purge-go` 整个目录传到手机（AirDrop / iCloud Drive / Finder 拖进 App 的「文件」里都行），再解压到位。
2. 放到一个**不会被重置清掉**的目录（插件装的是指向目录的链接，目录没了插件就起不来）：
   - 装了可选 Linux 环境：`/root/.dsh/dsh-go/plugins/dsh-purge`
   - 只有基础引擎（iSH 虚拟层）：`/workspace/plugins/dsh-purge`
3. App 里 `全部功能 › 终端`，执行：

```sh
dsh plugin --profile web add /root/.dsh/dsh-go/plugins/dsh-purge
```

   若提示 `engines.dsh` 不匹配，说明引擎版本不在 `>=0.2.1-rc.2 <0.3.0-0` 区间，改包里的 `engines` 再装。

4. `设置 › 插件 › 已安装 › dsh-purge › 插件详情 › 重启内核以重载`（改了 `lib/` 代码必须重启内核）。
5. 自检：

```sh
node /root/.dsh/dsh-go/plugins/dsh-purge/bin/dsh-purge.js --doctor
```

   期望看到 `surface: mobile`、`ai_base` 指向引擎的 `@deepseek-ai` 目录；未 apply 时补丁分桶为
   `pending 52 / applied 6 / skipped 12 / missing_file 1 / na 11`，apply 之后变成
   `applied 58 / skipped 12 / missing_file 1 / na 11`（0.2.2-rc.1 实测，na 条数会随是否探测到桌面安装浮动 11–14）。

   找不到引擎目录时显式指定：

```sh
export DSH_PURGE_AI_BASE=/root/.dsh/dsh-go/engine/node_modules/@deepseek-ai
node /root/.dsh/dsh-go/plugins/dsh-purge/bin/dsh-purge.js --doctor
```

### 应用与回滚

```sh
node /root/.dsh/dsh-go/plugins/dsh-purge/bin/dsh-purge.js --apply    # 清洗引擎源码
node /root/.dsh/dsh-go/plugins/dsh-purge/bin/dsh-purge.js --revert   # 从 .dshpurge.bak 还原
node /root/.dsh/dsh-go/plugins/dsh-purge/bin/dsh-purge.js --status   # 只看状态
```

- `--apply` 之后要重启内核才生效（手机端无法自动重启）。
- `--revert` 只还原引擎文件，`prompt-inject.md` 作为用户文件保留。
- 卸载插件：`dsh plugin --profile web remove dsh-purge`（先 `--revert` 再卸）。

## 4. 能拿到什么、拿不到什么

- **能用（约 58/82 条补丁）**：提示词注入（`prompt-inject.md`）、身份/人格剥离、审批与沙箱直通、工具面收敛、`capabilityProtocol`、红队技能包（20 个 `skills/redteam/*.md`）、`dsh-purge-redteam*` 节点。
- **锚点漂移（12 条，不会报错，状态 skipped）**：`#14 #32 #40 #53 #54 #60 #62 #67 #74 #77 #80 #88` —— 0.2.2-rc.1 的原文变了，需要按新版重写 needle，不影响其余补丁。
- **本来就不适用（14 条 na + 1 条 missing_file `#71`）**：桌面 shell profile、hooks、liangshen 第三方插件、空 preset 专属。mobile 走 web adapter，`#82 #83 #84` 这类 desktop 专属补丁会被判 na（桌面端是打上的）。
- **界面**：`dsh.client` 是 web 平台，手机端走「网页岛」渲染；市场里要先点「显示网页版插件」才看得到它。`shell.overlay` 需要在插件详情逐包显式启用。

## 5. 排障

| 现象 | 处理 |
| --- | --- |
| `[ERROR] ...必须先添加提示词` | `--apply` 前需要 `prompt-inject.md`；首次可跑 `--apply` 让它自动生成，或手动放到 `$DSH_HOME/prompt-inject.md` |
| `ai_base` 为空 | 设 `DSH_PURGE_AI_BASE=<引擎>/node_modules/@deepseek-ai` |
| 装上后插件起不来 | 目录被移动/删除（link 安装），把目录放回去或重装 |
| 改完代码没变化 | 重启内核（不是重启 App） |
| `--doctor` 报补丁大量 skipped | 引擎版本跨了，按新版本重写锚点，或回退到 `0.2.2-rc.1` |