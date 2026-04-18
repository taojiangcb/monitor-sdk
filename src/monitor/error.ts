import { report } from "../core/report/report";
import { ReportTypeEnum } from "../constants/report-type-enum";
import { ReportNameEnum } from "../constants/report-name-enum";

/**
 * 资源加载错误
 * @param error
 */
const resourceError = (error: ErrorEvent) => {
  // 区分资源加载错误与 JS 运行时错误：
  // - 运行时错误会有 error.error（Error 对象），不应当由资源上报处理
  // - 资源加载的 event.target 是 HTMLElement（如 <img>, <link>, <script>），且 event.error 为 null
  if (error && (error as any).error) {
    // 是 JS runtime error，交由 window.onerror / 其他错误处理器处理
    return;
  }

  const target = error?.target as HTMLElement | null;
  if (!target || !(target instanceof HTMLElement)) {
    // 不是资源元素，忽略
    return;
  }

  const meta = {
    tagName: target.tagName,
    src: (target as any).src || (target as any).href,
    outerHTML: target.outerHTML,
  };

  // 仅在确认为资源加载失败时上报
  report(
    ReportTypeEnum.ERROR,
    ReportNameEnum.RESOURCE_ERROR,
    {
      message: `Resource load failed: ${meta.src || meta.tagName}`,
      type: "resource",
    },
    meta,
  );
};

/**
 * Promise 未处理的拒绝错误
 * @param event
 */
const unhandledrejection = (event: PromiseRejectionEvent) => {
  const reason = event?.reason;
  report(ReportTypeEnum.ERROR, ReportNameEnum.PROMISE_ERROR, {
    message: reason?.message || String(reason),
    type: "promise",
    stack: reason?.stack || null,
  });
};

/** 原始的 window.onerror */
let oldWinError = window.onerror;

/**
 * 开启错误监听
 */
function setupErrorListeners() {
  /** 资源加载错误 */
  window.addEventListener("error", resourceError, true);
  oldWinError = window.onerror;

  /** js 运行错误 */
  window.onerror = function (event, source, lineno, colno, error) {
    report(ReportTypeEnum.ERROR, ReportNameEnum.JS_ERROR, {
      message: error?.message || String(event),
      stack: error?.stack,
      type: "javascript",
      source,
      lineno,
      colno,
    });
  };

  /** Promise 未处理的拒绝错误 */
  window.addEventListener("unhandledrejection", unhandledrejection, false);
}

function disabledErrorListener() {
  // 注意：注册时使用了 capture = true，需要以相同参数移除
  window.removeEventListener("error", resourceError, true);
  window.removeEventListener("unhandledrejection", unhandledrejection, false);
  window.onerror = oldWinError;
}

export default {
  setupErrorListeners,
  disabledErrorListener,
};
