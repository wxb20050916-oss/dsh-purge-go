import { adapterFor, detectSurface } from "./surface.js";
import * as desktop from "./desktop.js";
import * as mobile from "./mobile.js";
import * as web from "./web.js";

/**
 * mobile = DSH Go 内嵌引擎：沿用 web 的端口/请求工具，但重启换成「提示用户去 App 重启内核」。
 */
const mobileAdapter = {
  ...web,
  restartNote: () => mobile.restartNote(),
  scheduleRestart: () => mobile.restartPlan(),
  scheduleCleanupRestart: () => mobile.restartPlan(),
};

const ADAPTERS = {
  web,
  desktop,
  mobile: mobileAdapter,
};

export function currentSurface(input) {
  return detectSurface(input);
}

export function hostAdapter(kind = detectSurface()) {
  return ADAPTERS[adapterFor(kind)] || web;
}

export function scheduleRestart(request, ctx, options = {}) {
  return hostAdapter().scheduleRestart(request, ctx, options);
}

export function scheduleCleanupRestart(opts) {
  return hostAdapter().scheduleCleanupRestart(opts);
}

export function restartNote() {
  return hostAdapter().restartNote();
}