import { ReportTypeEnum } from "../../constants/report-type-enum";
import { report } from "../../core/report/report";
import { API_TYPE, requestMetadata } from ".";
import { createRequestMark } from "./performance";
import { ReportNameEnum } from "../../constants/report-name-enum";
import { generateUniqueIdentifier } from "../../core/identity";

/**
 * 监听 fetch 请求
 */
export function overrideFetch() {
  if (!window.fetch) return;

  const originFetch = window.fetch;
  window.fetch = function (
    input: RequestInfo | URL,
    init?: RequestInit,
  ): Promise<Response> {
    const url = typeof input === "string" ? input : input.toString();
    const method = init?.method || "GET";
    const requestId = generateUniqueIdentifier();

    // 创建性能标记
    const performanceMark = createRequestMark(requestId, url);

    // 存储请求信息
    requestMetadata.set(requestId, {
      url,
      method,
      type: API_TYPE.FETCH,
      startTime: performance.now(),
      performanceMark,
    });

    return originFetch
      .call(this, input, init)
      .then((response) => {
        // 结束性能标记
        const metadata = requestMetadata.get(requestId);
        if (metadata?.performanceMark) {
          metadata.performanceMark.markEnd();
        }

        // 更新请求结果信息
        if (metadata) {
          metadata.status = response.status;
          metadata.success = response.ok;
        }

        // 上报基础成功信息（性能数据由 PerformanceObserver 处理）
        report(ReportTypeEnum.API, ReportNameEnum.FETCH_SUCCESS, {
          url,
          type: API_TYPE.FETCH,
          name: `${method} ${url}`,
          status: response.status,
          statusText: response.statusText,
          success: response.ok,
          requestId,
        });

        // 如果状态码表示错误，也要记录
        if (!response.ok) {
          report(ReportTypeEnum.API, ReportNameEnum.FETCH_HTTP_ERROR, {
            url,
            type: API_TYPE.FETCH,
            name: `${method} ${url}`,
            status: response.status,
            statusText: response.statusText,
            message: `HTTP ${response.status}: ${response.statusText}`,
            requestId,
          });
        }

        return response;
      })
      .catch((error) => {
        // 结束性能标记
        const metadata = requestMetadata.get(requestId);
        if (metadata?.performanceMark) {
          metadata.performanceMark.markEnd();
        }

        // 更新请求结果信息
        if (metadata) {
          metadata.success = false;
        }

        // 记录网络错误或其他异常
        report(ReportTypeEnum.API, ReportNameEnum.FETCH_NETWORK_ERROR, {
          url,
          type: API_TYPE.FETCH,
          name: `${method} ${url}`,
          error: error.message,
          stack: error.stack,
          success: false,
          requestId,
        });

        throw error; // 重新抛出错误，保持原有行为
      });
  };
}

/**
 * 监听 XMLHttpRequest 请求
 */
export function overrideXHR() {
  if (!window.XMLHttpRequest) return;
  const OriginalXHR = window.XMLHttpRequest;

  function MonitorXMLHttpRequest() {
    const xhr = new OriginalXHR();
    let url: string;
    let method: string;
    let requestId: string;
    let performanceMark: ReturnType<typeof createRequestMark>;

    // 重写 open 方法来获取请求信息
    const originalOpen = xhr.open;
    xhr.open = function (method_: string, url_: string | URL, ...args: any[]) {
      method = method_;
      url = typeof url_ === "string" ? url_ : url_.toString();
      requestId = generateUniqueIdentifier();
      // 创建性能标记
      performanceMark = createRequestMark(requestId, url);

      // 存储请求信息
      requestMetadata.set(requestId, {
        url,
        method,
        type: API_TYPE.XHR,
        startTime: performance.now(),
        performanceMark,
      });

      return originalOpen.apply(this, [method_, url_, ...args] as any);
    };

    // 重写 send 方法，记录请求体
    const originalSend = xhr.send;
    xhr.send = function (
      body?: Document | XMLHttpRequestBodyInit | null | undefined,
    ) {
      // 记录请求参数
      (xhr as any)._requestBody = body!;
      return originalSend.apply(this, [body]);
    };

    // 监听 readyStateChange 事件
    xhr.addEventListener("readystatechange", function () {
      if (xhr.readyState === 4) {
        // 结束性能标记
        if (performanceMark) {
          performanceMark.markEnd();
        }

        // 更新请求结果信息
        const metadata = requestMetadata.get(requestId);
        if (metadata) {
          metadata.status = xhr.status;
          metadata.success = xhr.status >= 200 && xhr.status < 400;
        }

        const apiInfo = {
          url,
          type: API_TYPE.XHR,
          name: `${method} ${url}`,
          method,
          status: xhr.status,
          statusText: xhr.statusText,
          requestId,
        };

        if (xhr.status === 0) {
          // 网络错误或请求被取消
          report(ReportTypeEnum.API, ReportNameEnum.XHR_NETWORK_ERROR, {
            ...apiInfo,
            message: "Network error or request cancelled",
            success: false,
          });
        } else if (xhr.status >= 400) {
          // HTTP 错误
          report(ReportTypeEnum.API, ReportNameEnum.XHR_HTTP_ERROR, {
            ...apiInfo,
            message: `HTTP ${xhr.status}: ${xhr.statusText}`,
            success: false,
          });
        } else {
          try {
            // 获取请求参数
            const requestParams = (xhr as any)._requestBody;
            // 获取响应内容（注意：可能是文本或 json，但大多数不建议直接上报）
            let response: any = undefined;
            const [, queryString] = xhr.responseURL.split("?");
            try {
              response =
                xhr.responseType === "" || xhr.responseType === "text"
                  ? xhr.responseText
                  : xhr.response;
            } catch {}

            let responseObject = undefined;
            if (typeof response === "string" && response) {
              try {
                responseObject = JSON.parse(response);
              } catch {
                responseObject = response;
              }
            }

            report(ReportTypeEnum.API, ReportNameEnum.XHR_DETAIL, {
              ...apiInfo,
              requestParams,
              response: responseObject,
              queryString,
              success: true,
            });
          } catch (e) {
            // 忽略序列化或读取异常
          }

          // 成功请求
          report(ReportTypeEnum.API, ReportNameEnum.XHR_SUCCESS, {
            ...apiInfo,
            success: true,
          });
        }
      }
    });

    // 监听错误事件
    xhr.addEventListener("error", function (error) {
      if (performanceMark) {
        performanceMark.markEnd();
      }

      const metadata = requestMetadata.get(requestId);
      if (metadata) {
        metadata.success = false;
      }

      report(ReportTypeEnum.API, ReportNameEnum.XHR_ERROR, {
        url,
        type: API_TYPE.XHR,
        name: `${method} ${url}`,
        method,
        message: "XMLHttpRequest error",
        success: false,
        requestId,
        error,
      });
    });

    // 监听超时事件
    xhr.addEventListener("timeout", function () {
      if (performanceMark) {
        performanceMark.markEnd();
      }

      const metadata = requestMetadata.get(requestId);
      if (metadata) {
        metadata.success = false;
      }

      report(ReportTypeEnum.API, ReportNameEnum.XHR_TIMEOUT, {
        url,
        type: API_TYPE.XHR,
        name: `${method} ${url}`,
        method,
        message: "XMLHttpRequest timeout",
        success: false,
        requestId,
      });
    });

    return xhr;
  }

  // 保持原型链和静态属性
  MonitorXMLHttpRequest.prototype = OriginalXHR.prototype;
  Object.setPrototypeOf(MonitorXMLHttpRequest, OriginalXHR);

  // 安全复制静态属性：使用描述符并跳过不可写或会报错的属性
  Object.getOwnPropertyNames(OriginalXHR).forEach((prop) => {
    // 跳过 prototype/name/length 等不应被覆盖的内置属性
    if (prop === "prototype" || prop === "name" || prop === "length") return;
    const desc = Object.getOwnPropertyDescriptor(OriginalXHR, prop);
    if (!desc) return;
    // 如果属性是不可配置且目标已有同名不可配置属性，跳过
    try {
      Object.defineProperty(MonitorXMLHttpRequest, prop, desc);
    } catch (e) {
      // 忽略无法定义的属性（如只读内置属性）
    }
  });

  window.XMLHttpRequest = MonitorXMLHttpRequest as any;
}
