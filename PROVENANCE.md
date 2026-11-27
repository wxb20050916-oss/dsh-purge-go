# dsh-purge 1.1.71-go.2 (DSH Go portable build)

本仓库是 dsh-purge 1.1.71 的移动端移植版（iPhone / Android 的 DSH Go 本机引擎可用）。
仅新增 mobile 适配层：lib/mobile.js、surface/host 分支、跳过桌面 asar/shim 步骤、不 spawn 自重启。

## 校验值

- 文件：dsh-purge-1.1.71-go.2.tgz
- 字节：1683152
- sha256：$sha256
- md5：$md5

## 安装

```
plugin_manager action="install_bundle"
target="https://cdn.jsdelivr.net/gh/wxb20050916-oss/dsh-purge-go@SHA/dsh-purge-1.1.71-go.2.tgz"
```

或 github:wxb20050916-oss/dsh-purge-go#SHA。
