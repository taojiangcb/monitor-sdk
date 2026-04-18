import { ReportNameEnum } from "../../constants/report-name-enum";
import { ReportTypeEnum } from "../../constants/report-type-enum";
import { flushImmediateReports, report } from "../../core/report/report";
import { PageInfo } from "../../define-objects/page-info";
import apiMonitor from "../api";
import error from "../error";

let lastPageUrl: string = window.location.href;

function getPageInfo(): PageInfo {
  const page = {
    url: window?.location?.href,
    title: document?.title,
    referrer: document?.referrer
      ? document.referrer
      : lastPageUrl !== window.location.href
        ? lastPageUrl
        : "",
  };
  lastPageUrl = window.location.href;
  return page;
}

/**
 * 监听页面卸载事件，刷新 & 关闭
 * @param event
 */
const beforeunloadHandler = (event: Event) => {
  flushImmediateReports();
  apiMonitor.disableListenerApi();
  error.disabledErrorListener();
  window.removeEventListener("beforeunload", beforeunloadHandler, true);
  window.removeEventListener("visibilitychange", visibilitychangeHandler, true);
  window.removeEventListener("blur", blurHandler, true);
  window.removeEventListener("focus", focusHandler, true);
  document.removeEventListener("click", onClick, true);
};

const visibilitychangeHandler = (event: Event) => {
  report(ReportTypeEnum.EVENT, ReportNameEnum.VISIBILITY_CHANGE, {
    state: document.visibilityState,
  });
  if (!document.hidden) {
    flushImmediateReports();
  }
};

/** 上报 pv */
const pv = function (args?: any[]) {
  report(
    ReportTypeEnum.EVENT,
    ReportNameEnum.PAGE_VIEW,
    { args },
    undefined,
    true,
  );
};

/** 监控 pv 上报 */
const pvListener = function () {
  const { history } = window || {};
  const originalPushState = history?.pushState;
  const originalReplaceState = history?.replaceState;

  if (!originalPushState || !originalReplaceState) return;

  history.pushState = function (...args) {
    // 处理 pushState 逻辑
    originalPushState.apply(this, args);
    pv(args);
  };

  history.replaceState = function (...args) {
    // 处理 replaceState 逻辑
    originalReplaceState.apply(this, args);
    const pageInfo = getPageInfo();
    if (pageInfo.url !== lastPageUrl) {
      pv(args);
    }
  };
};

const blurHandler = function (event: Event) {
  report(ReportTypeEnum.EVENT, ReportNameEnum.TAB_CHANGE, { type: "blur" });
};

const focusHandler = function (event: Event) {
  report(ReportTypeEnum.EVENT, ReportNameEnum.TAB_CHANGE, { type: "focus" });
};

const onClick = async (e: MouseEvent) => {
  const target = e.target as Element | null;
  if (!target) return;

  if (target === document.documentElement) {
    // target 是 html 根目录
    return;
  }

  if (target === document.body) {
    // target 是 body 元素
    return;
  }

  let outerHTML: string = target.outerHTML;
  if (outerHTML && outerHTML.length > 1000) {
    outerHTML = outerHTML.substring(0, 1000);
  }
  const meta = {
    tagName: target.tagName,
    id: target.id,
    className: target.className,
    outerHTML,
  };
  report(ReportTypeEnum.EVENT, ReportNameEnum.CLICK, e, meta);
};

function setupListenerPage() {
  // "beforeunload" 在页面刷新、关闭、跳转时触发，适合做离开上报，但部分浏览器可能限制异步操作
  window.addEventListener("beforeunload", beforeunloadHandler, true);
  // "visibilitychange" 主要用于页面可见性变化，不一定代表离开页面，不建议单独用于离开上报
  window.addEventListener("visibilitychange", visibilitychangeHandler, true);

  // tab 切换监听
  window.addEventListener("blur", blurHandler, true);
  window.addEventListener("focus", focusHandler, true);

  /** 监听页面上的点击事件 */
  document.addEventListener("click", onClick, true);

  // 监听 pv 上报
  pvListener();
}

export default {
  setupListenerPage,
  getPageInfo,
  pv,
};
