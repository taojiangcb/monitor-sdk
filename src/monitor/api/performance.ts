import { ReportTypeEnum } from "../../constants/report-type-enum";
import { report } from "../../core/report/report";
import { ApiInfo } from "../../define-objects/api-info";
import { getOriginalConsole } from "../interaction/console";
import { API_TYPE, requestMetadata } from ".";
import { ReportNameEnum } from "../../constants/report-name-enum";

const measureRequestMap = new Map<string, string>(); // measure -> requestId
// 允许的时间误差范围（毫秒）
let TIME_TOLERANCE = 50;

type ObserverLike = PerformanceObserver | { disconnect: () => void };

let performanceObservers:
  | {
      resourceObserver: ObserverLike;
      measureObserver: ObserverLike;
    }
  | undefined;

/**
 * 检测 WebView 能力
 * @returns
 */
function detectWebViewCapabilities() {
  const capabilities = {
    isWebView: false,
    supportPerformanceObserver: false,
    supportResourceTiming: false,
    supportUserTiming: false,
    webViewType: "unknown",
  };

  // 检测 WebView 环境
  const ua = navigator.userAgent;
  if (/iPhone|iPad/.test(ua)) {
    if (/Version\/[\d.]+.*Safari/.test(ua)) {
      capabilities.webViewType = "safari";
    } else {
      capabilities.isWebView = true;
      capabilities.webViewType = "ios-webview";
    }
  } else if (/Android/.test(ua)) {
    if (/Chrome\/[\d.]+/.test(ua) && !/wv/.test(ua)) {
      capabilities.webViewType = "chrome";
    } else {
      capabilities.isWebView = true;
      capabilities.webViewType = "android-webview";
    }
  }

  // 检测 API 支持
  capabilities.supportPerformanceObserver = "PerformanceObserver" in window;
  capabilities.supportResourceTiming = "PerformanceResourceTiming" in window;
  capabilities.supportUserTiming =
    "performance" in window &&
    typeof performance.mark === "function" &&
    typeof performance.measure === "function";

  return capabilities;
}

/**
 * 监听网络性能数据 - 使用 User Timing API 方案
 */
function setupPerformanceObserver() {
  const OControl = getOriginalConsole();
  const capabilities = detectWebViewCapabilities();

  if (!capabilities.supportPerformanceObserver) {
    OControl.warn("PerformanceObserver not supported, using fallback");
    return setupFallbackPerformanceMonitor();
  }

  try {
    // 资源监听器
    const resourceObserver = new PerformanceObserver((list) => {
      const entries = list.getEntries();
      for (const entry of entries) {
        if (
          entry.entryType === "resource" &&
          ((entry as PerformanceResourceTiming).initiatorType === "fetch" ||
            (entry as PerformanceResourceTiming).initiatorType ===
              "xmlhttprequest")
        ) {
          handleResourceTiming(entry as PerformanceResourceTiming);
        }
      }
    });

    // 测量监听器 - 增加错误处理
    const measureObserver = new PerformanceObserver((list) => {
      try {
        const entries = list.getEntries();
        for (const entry of entries) {
          if (
            entry.entryType === "measure" &&
            entry.name.startsWith("api-request-")
          ) {
            handleApiMeasure(entry as PerformanceMeasure);
          }
        }
      } catch (error) {
        OControl.warn("measureObserver error:", error);
      }
    });

    // 安全的 observe 调用
    try {
      resourceObserver.observe({ entryTypes: ["resource"] });
    } catch (error) {
      OControl.warn("Resource observer setup failed:", error);
    }

    try {
      measureObserver.observe({ entryTypes: ["measure"] });
    } catch (error) {
      OControl.warn("Measure observer setup failed:", error);
    }

    return { resourceObserver, measureObserver };
  } catch (error) {
    OControl.error("Failed to setup PerformanceObserver:", error);
    return setupFallbackPerformanceMonitor();
  }
}

/**
 * 降级方案 - 定时轮询
 */
function setupFallbackPerformanceMonitor() {
  const OControl = getOriginalConsole();
  let isRunning = true;
  const processedResources = new Set<string>();
  const processedMeasures = new Set<string>();

  const pollPerformanceEntries = () => {
    if (!isRunning) return;

    try {
      // 处理资源条目
      const resources = performance.getEntriesByType(
        "resource",
      ) as PerformanceResourceTiming[];
      resources.forEach((entry) => {
        const key = `${entry.name}-${entry.startTime}`;
        if (
          !processedResources.has(key) &&
          (entry.initiatorType === "fetch" ||
            entry.initiatorType === "xmlhttprequest")
        ) {
          processedResources.add(key);
          handleResourceTiming(entry);
        }
      });

      // 处理测量条目
      const measures = performance.getEntriesByType(
        "measure",
      ) as PerformanceMeasure[];
      measures.forEach((entry) => {
        const key = `${entry.name}-${entry.startTime}`;
        if (
          !processedMeasures.has(key) &&
          entry.name.startsWith("api-request-")
        ) {
          processedMeasures.add(key);
          handleApiMeasure(entry);
        }
      });
    } catch (error) {
      OControl.warn("Fallback performance monitor error:", error);
    }

    setTimeout(pollPerformanceEntries, 1000); // 1秒轮询
  };

  setTimeout(pollPerformanceEntries, 100); // 延迟启动

  return {
    resourceObserver: {
      disconnect: () => {
        isRunning = false;
      },
    },
    measureObserver: {
      disconnect: () => {
        isRunning = false;
      },
    },
  };
}

/**
 * 处理资源时序数据
 */
function handleResourceTiming(resourceEntry: PerformanceResourceTiming) {
  const url = resourceEntry.name;

  // 策略1：遍历所有相关的 measure，通过时间和 URL 匹配
  const allMeasures = performance.getEntriesByType(
    "measure",
  ) as PerformanceMeasure[];
  const apiMeasures = allMeasures.filter((m) =>
    m.name.startsWith("api-request-"),
  );

  for (const measure of apiMeasures) {
    const requestId =
      measureRequestMap.get(measure.name) || (measure as any).detail?.requestId;
    if (!requestId) continue;

    const metadata = requestMetadata.get(requestId);
    if (!metadata) continue;

    // 匹配条件：URL 相同 且 开始时间接近
    if (
      metadata.url === url &&
      Math.abs(measure.startTime - resourceEntry.startTime) <= TIME_TOLERANCE
    ) {
      const performanceData: Partial<ApiInfo> = {
        url: metadata.url,
        type: metadata.type,
        startTime: resourceEntry.startTime,
        duration: resourceEntry.duration,
        name: `${metadata.method} ${metadata.url}`,
        requestId,
        // 性能细节
        dns: resourceEntry.domainLookupEnd - resourceEntry.domainLookupStart,
        tcp: resourceEntry.connectEnd - resourceEntry.connectStart,
        ssl:
          resourceEntry.secureConnectionStart > 0
            ? resourceEntry.connectEnd - resourceEntry.secureConnectionStart
            : 0,
        ttfb: resourceEntry.responseStart - resourceEntry.requestStart,
        responseTime: resourceEntry.responseEnd - resourceEntry.responseStart,
        transferSize: resourceEntry.transferSize,
        encodedBodySize: resourceEntry.encodedBodySize,
        decodedBodySize: resourceEntry.decodedBodySize,
        status: metadata.status,
        success: metadata.success,
      };

      // 上报性能数据
      report(
        ReportTypeEnum.API,
        ReportNameEnum.API_PERFORMANCE,
        performanceData,
      );

      // 清理数据 - 添加 cleanup 调用
      if (metadata.performanceMark) {
        metadata.performanceMark.cleanup();
      }
      requestMetadata.delete(requestId);
      performance.clearMeasures(measure.name);
      measureRequestMap.delete(measure.name);

      return; // 找到匹配项后退出
    }
  }
}

/**
 * 处理 API 测量数据 - 改进版
 */
function handleApiMeasure(measure: PerformanceMeasure) {
  const OControl = getOriginalConsole();

  try {
    let requestId =
      measureRequestMap.get(measure.name) || (measure as any).detail?.requestId;

    if (!requestId) {
      // 从 measure name 解析 requestId
      const prefix = "api-request-";
      if (measure.name.startsWith(prefix)) {
        const parsedRequestId = measure.name.slice(prefix.length);
        const metadata = requestMetadata.get(parsedRequestId);
        if (metadata) {
          // 尝试找到对应的 resource timing
          tryMatchResourceTiming(measure, parsedRequestId, metadata);
        }
      }
      return;
    }

    const metadata = requestMetadata.get(requestId);
    if (!metadata) return;

    // 尝试匹配 resource timing
    tryMatchResourceTiming(measure, requestId, metadata);
  } catch (error) {
    OControl.warn("handleApiMeasure error:", error);
  }
}

/**
 * 尝试匹配 resource timing
 */
function tryMatchResourceTiming(
  measure: PerformanceMeasure,
  requestId: string,
  metadata: {
    url: string;
    method: string;
    type: API_TYPE;
    status?: number;
    success?: boolean;
  },
) {
  const findMatchingResource = () => {
    const resources = performance.getEntriesByType(
      "resource",
    ) as PerformanceResourceTiming[];
    return resources.find((r) => {
      return (
        r.name === metadata.url &&
        Math.abs(r.startTime - measure.startTime) <= TIME_TOLERANCE &&
        (r.initiatorType === "fetch" || r.initiatorType === "xmlhttprequest")
      );
    });
  };

  let resource = findMatchingResource();

  if (!resource) {
    // 短延迟后重试一次
    setTimeout(() => {
      const r = findMatchingResource();
      if (r) {
        handleResourceTiming(r);
      }
    }, 100);
  } else {
    handleResourceTiming(resource);
  }
}

/**
 * 增强版请求标记 - WebView 兼容
 */
export function createRequestMark(requestId: string, url: string) {
  if (!("performance" in window)) {
    return createFallbackMark(requestId, url);
  }

  const OControl = getOriginalConsole();
  const capabilities = detectWebViewCapabilities();

  if (!capabilities.supportUserTiming) {
    return createFallbackMark(requestId, url);
  }

  try {
    const measureName = `api-request-${requestId}`;
    const startMarkName = `api-start-${requestId}`;
    const endMarkName = `api-end-${requestId}`;

    measureRequestMap.set(measureName, requestId);

    // 安全的 mark 创建
    try {
      performance.mark(startMarkName);
    } catch (markError) {
      OControl.warn("Failed to create start mark:", markError);
      return createFallbackMark(requestId, url);
    }

    return {
      markEnd: () => {
        try {
          performance.mark(endMarkName);
          performance.measure(measureName, startMarkName, endMarkName);

          // 尝试设置 detail，但不强制要求
          try {
            const measures = performance.getEntriesByName(
              measureName,
              "measure",
            );
            if (measures.length > 0) {
              (measures[0] as any).detail = { requestId, url };
            }
          } catch (detailError) {
            // 忽略 detail 设置失败
          }
        } catch (error) {
          OControl.warn("Failed to create performance measure:", error);
        }
      },
      cleanup: () => {
        try {
          performance.clearMarks(startMarkName);
          performance.clearMarks(endMarkName);
          performance.clearMeasures(measureName);
          measureRequestMap.delete(measureName);
        } catch (error) {
          // 忽略清理错误
        }
      },
    };
  } catch (error) {
    OControl.warn("Failed to create performance mark:", error);
    return createFallbackMark(requestId, url);
  }
}

/**
 * 降级标记方案 - 使用简单时间记录
 */
function createFallbackMark(requestId: string, url: string) {
  const startTime = performance.now();

  return {
    markEnd: () => {
      const endTime = performance.now();
      const duration = endTime - startTime;

      // 直接触发处理，不依赖 PerformanceObserver
      setTimeout(() => {
        handleFallbackTiming(requestId, url, startTime, duration);
      }, 0);
    },
    cleanup: () => {
      // 清理 requestMetadata
      requestMetadata.delete(requestId);
    },
  };
}

/**
 * 降级时序处理
 */
function handleFallbackTiming(
  requestId: string,
  url: string,
  startTime: number,
  duration: number,
) {
  const metadata = requestMetadata.get(requestId);
  if (!metadata) return;

  // 创建基础性能数据（没有详细的网络时序）
  const performanceData: Partial<ApiInfo> = {
    url: metadata.url,
    type: metadata.type,
    startTime,
    duration,
    name: `${metadata.method} ${metadata.url}`,
    requestId,
    status: metadata.status,
    success: metadata.success,
    // WebView 中可能无法获取的详细时序，设为 0 或 undefined
    dns: 0,
    tcp: 0,
    ssl: 0,
    ttfb: 0,
    responseTime: duration, // 使用总时长作为响应时间
  };

  report(ReportTypeEnum.API, ReportNameEnum.API_PERFORMANCE, performanceData);

  // 清理数据 - 添加 cleanup 调用
  if (metadata.performanceMark) {
    metadata.performanceMark.cleanup();
  }
  requestMetadata.delete(requestId);
}

export function setupApiPerformanceMonitoring() {
  const capabilities = detectWebViewCapabilities();

  // 根据环境调整配置
  if (capabilities.isWebView) {
    // WebView 环境，使用更保守的配置
    TIME_TOLERANCE = 200; // 增加时间容错
  }

  performanceObservers = setupPerformanceObserver();
}

export function disableApiPerformanceMonitoring() {
  if (performanceObservers) {
    performanceObservers.resourceObserver.disconnect();
    performanceObservers.measureObserver.disconnect();
    performanceObservers = undefined;
  }

  // 清理请求元数据和性能标记
  for (const [requestId, metadata] of requestMetadata) {
    if (metadata.performanceMark) {
      metadata.performanceMark.cleanup();
    }
  }

  requestMetadata.clear();
  measureRequestMap.clear(); // 清理映射
}
