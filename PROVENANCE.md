# dsh-purge 1.1.71-go.2 (DSH Go portable build)

dsh-purge 1.1.71 的移动端移植版，供 iPhone / Android 上的 DSH Go 本机引擎使用。
改动只有 mobile 适配层：新增 lib/mobile.js、surface/host 增加 mobile 分支、
跳过桌面专属步骤（asar 换包 / cmd-flash shim / spawn 自重启），不再尝试重启宿主。

## 产物与校验值

- 文件：dsh-purge-1.1.71-go.2.tgz
- 字节：1683152
- sha256：cc7f632cc4cd14aaa5c2233fcf32ff9dfc776e333996fe207463888f05348768
- md5：4cfcc4617e85647eb7f67482302fa952

## 安装

plugin_manager action="install_bundle" target="github:wxb20050916-oss/dsh-purge-go#<SHA>"

## 还原

apply 时会为每个被改动的引擎文件写 .dshpurge.bak，--revert 语义可 100% 还原（已在 0.2.2-rc.1 上实测）。
