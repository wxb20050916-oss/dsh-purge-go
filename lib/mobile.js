/**
 * DSH Go（iOS / Android 本机引擎）移动端适配层。
 *
 * 目标：让 dsh-purge 在 App 内嵌的 NodeMobile 引擎里跑得起来、且不因为「无法 spawn 自重启 /
 * 没有 Electron / 没有 app.asar / 没有 Windows shim」而误判失败。
 *
 * 设计原则：
 *  - 只做能力降级，不改写清洗逻辑：补丁照样打、备份照样留、回滚照样可用。
 *  - 一切桌面专属动作（cmd-flash shim、asar 解包换包、detached helper 重启）在移动端短路，
 *    改为在界面上提示「设置 › 插件 › 插件详情 › 重启内核以重载」。
 *  - 判定失败时按「能跑」处理（宁可少做一次重启，也不要整次 Apply 失败）。
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

let cachedSpawnProbe = null;

function norm(value) {
  return String(value || "").trim().toLowerCase();
}

/**
 * 是否运行在 DSH Go 的嵌入式引擎里。
 * 判定顺序：显式开关 → 引擎/平台特征 → 路径特征。
 * 显式开关可覆盖一切：DSH_GO=1 / DSH_GO=0。
 */
export function isDshGo(env = process.env, platform = process.platform) {
  const flag = norm(env.DSH_PURGE_SURFACE || env.DSH_GO || env.DSHGO || env.DSH_GO_HOST);
  if (flag === "1" || flag === "true" || flag === "yes" || flag === "mobile" || flag === "dshgo") return true;
  if (flag === "0" || flag === "false" || flag === "no") return false;

  const surface = norm(env.DSH_SURFACE);
  if (surface === "mobile" || surface === "dshgo") return true;

  if (platform === "ios" || platform === "android") return true;

  const versions = process.versions || {};
  if (versions.nodemobile || versions.nodeMobile || versions.NodeMobile) return true;
  if (env.NODE_MOBILE || env.NODEMOBILE) return true;

  // App 内引擎的 DSH_HOME 落在应用沙盒里。
  const home = String(env.DSH_HOME || "");
  if (home) {
    const n = home.replace(/\\/g, "/").toLowerCase();
    if (n.includes("/data/data/") || n.includes("/data/user/") || n.includes("/library/application support/mobilesdk") ||
        n.includes("/library/containers/") || n.includes("/var/mobile/containers/") ||
        n.includes("/files/home/") || n.includes("/documents/dsh/") || n.includes("/dsh-go/")) {
      return true;
    }
  }

  // Android 的 DSH Go 把引擎装进 PRoot 的 Alpine 里：platform 是 linux，看不出"移动"，
  // 但根文件系统是 Alpine、且引擎装在 /root/.dsh/dsh-go 下，这两个特征足够区分服务器 Linux。
  if (platform === "linux") {
    try {
      if (fs.existsSync("/etc/alpine-release") && fs.existsSync("/root/.dsh")) return true;
    } catch {
      /* 无权限就当不是 */
    }
    try {
      if (fs.existsSync("/root/.dsh/dsh-go/engine") || fs.existsSync("/workspace/.dsh-go")) return true;
    } catch {
      /* ignore */
    }
  }

  // iOS：App 沙盒外还能看到 /var/mobile 或 MobileSDK 的容器路径，用来把 macOS 排除掉。
  if (platform === "darwin") {
    try {
      const exec = String(process.execPath || "").toLowerCase();
      if (exec.includes("/var/containers/bundle/application/") || exec.includes("/var/mobile/")) return true;
    } catch {
      /* ignore */
    }
  }
  return false;
}

/**
 * 能不能自己 spawn 一个 detached 子进程来重启宿主。
 * iOS 沙盒里 NodeMobile 没有 fork/exec，spawn 会 EACCES/ENOENT；
 * 就算能 spawn，重启 App 内的内核也不是重启宿主进程——只能由 App 自己做。
 */
export function canSelfRestart(env = process.env, platform = process.platform) {
  // 移动端内核由 App 托管，spawn 出来的 detached helper 不会重启宿主，只会多个僵尸进程。
  if (isDshGo(env, platform)) return false;
  if (cachedSpawnProbe !== null) return cachedSpawnProbe;
  let ok = false;
  try {
    ok = typeof process.execPath === "string" && process.execPath.length > 0 && fs.existsSync(process.execPath);
  } catch {
    ok = false;
  }
  cachedSpawnProbe = ok;
  return cachedSpawnProbe;
}

/** 移动端没有「重启宿主」，只有「重启内核」。 */
export function restartNote() {
  return "DSH Go 无法自重启宿主：请到 设置 › 插件 › 已安装 › 插件详情 › 重启内核以重载";
}

export function restartPlan() {
  return {
    restarting: false,
    clean: true,
    mobile: true,
    note: restartNote(),
  };
}

/** 除了 DSH_HOME，还可能要额外找引擎根的候选目录。 */
export function aiBaseHints(env = process.env) {
  const out = [];
  const push = (v) => {
    if (!v) return;
    const s = String(v).trim();
    if (s && !out.includes(s)) out.push(s);
  };
  push(env.DSH_PURGE_AI_BASE);
  push(env.DSH_AI_BASE);
  push(env.DSH_GO_ENGINE_ROOT);
  push(env.DSH_ENGINE_ROOT);
  const home = String(env.DSH_HOME || "");
  if (home) {
    push(path.join(home, "node_modules", "@deepseek-ai"));
    push(path.join(home, "engine", "node_modules", "@deepseek-ai"));
    push(path.join(home, "profiles", "web", "node_modules", "@deepseek-ai"));
    push(path.join(home, "dsh-go", "engine", "node_modules", "@deepseek-ai"));
  }
  push(path.join(os.homedir(), ".dsh", "node_modules", "@deepseek-ai"));
  return out;
}

/** 移动端能力自检，给 doctor / 状态面板用。 */
export function capabilityReport(env = process.env) {
  const rows = [];
  rows.push(["surface", isDshGo(env) ? "mobile(dsh-go)" : "web/desktop"]);
  rows.push(["DSH_HOME", env.DSH_HOME || "(unset)"]);
  rows.push(["自重启(spawn)", canSelfRestart() ? "可用" : "不可用 → 走 App 重启内核"]);
  rows.push(["cmd-flash shim", "跳过（非 Windows/无 PATH shim）"]);
  rows.push(["app.asar 解包", "跳过（App 内无 Electron asar）"]);
  rows.push(["备份/回滚", "可用（.dshpurge.bak 写在包旁）"]);
  return rows;
}