(function (global, factory) {
  typeof exports === 'object' && typeof module !== 'undefined' ? factory(exports) :
  typeof define === 'function' && define.amd ? define(['exports'], factory) :
  (global = typeof globalThis !== 'undefined' ? globalThis : global || self, factory(global.MonitorSDK = {}));
})(this, (function (exports) { 'use strict';

  var version$1 = "1.0.0";
  var pkg = {
  	version: version$1};

  const version = pkg.version;
  const postUrl = process.env.POST_URL || "https://test-trace.hmswork.space";
  process.env.MODE || "development";
  var config = {
      version,
      postUrl};

  exports.ReportTypeEnum = void 0;
  (function (ReportTypeEnum) {
      ReportTypeEnum["EVENT"] = "event";
      ReportTypeEnum["ERROR"] = "error";
      ReportTypeEnum["PERFORMANCE"] = "performance";
      ReportTypeEnum["API"] = "api";
      ReportTypeEnum["SOCKET"] = "web-socket";
  })(exports.ReportTypeEnum || (exports.ReportTypeEnum = {}));

  exports.ReportNameEnum = void 0;
  (function (ReportNameEnum) {
      // api 相关
      ReportNameEnum["FETCH_SUCCESS"] = "fetch_success";
      ReportNameEnum["FETCH_HTTP_ERROR"] = "fetch_http_error";
      ReportNameEnum["FETCH_NETWORK_ERROR"] = "fetch_network_error";
      ReportNameEnum["XHR_SUCCESS"] = "xhr_success";
      ReportNameEnum["XHR_HTTP_ERROR"] = "xhr_http_error";
      ReportNameEnum["XHR_NETWORK_ERROR"] = "xhr_network_error";
      ReportNameEnum["XHR_ERROR"] = "xhr_error";
      ReportNameEnum["XHR_TIMEOUT"] = "xhr_timeout";
      ReportNameEnum["XHR_DETAIL"] = "xhr_detail";
      ReportNameEnum["API_PERFORMANCE"] = "api_performance";
      // 错误相关
      ReportNameEnum["JS_ERROR"] = "js_error";
      ReportNameEnum["RESOURCE_ERROR"] = "resource_error";
      ReportNameEnum["PROMISE_ERROR"] = "promise_error";
      // 页面相关
      ReportNameEnum["CLICK"] = "click";
      ReportNameEnum["VISIBILITY_CHANGE"] = "visibility_change";
      ReportNameEnum["PAGE_VIEW"] = "page_view";
      ReportNameEnum["TAB_CHANGE"] = "tab_change";
      ReportNameEnum["WEB_VITAL"] = "web_vital";
      // WebSocket 相关
      ReportNameEnum["WS_CONNECTING"] = "ws_connecting";
      ReportNameEnum["WS_CONNECT"] = "ws_connect";
      ReportNameEnum["WS_DISCONNECT"] = "ws_disconnect";
      ReportNameEnum["WS_ERROR"] = "ws_error";
      // WS_MESSAGE = 'ws_message', // WebSocket 消息
      ReportNameEnum["WS_RECONNECT"] = "ws_reconnect";
      ReportNameEnum["WS_PERFORMANCE"] = "ws_performance";
      ReportNameEnum["WS_SEND_ERROR"] = "ws_send_error";
      // WS_MESSAGE_ERROR = 'ws_message_error', // WebSocket 消息错误
      // WS_MESSAGE_PARSE_ERROR = 'ws_message_parse_error', // WebSocket 消息解析错误
      // 控制台相关 event 类型
      ReportNameEnum["CONSOLE_ERROR"] = "console_error";
      ReportNameEnum["CONSOLE_WARN"] = "console_warn";
      ReportNameEnum["CONSOLE_INFO"] = "console_info";
      ReportNameEnum["CONSOLE_DEBUG"] = "console_debug";
      ReportNameEnum["CONSOLE_LOG"] = "console_log";
  })(exports.ReportNameEnum || (exports.ReportNameEnum = {}));

  /**
   * 资源加载错误
   * @param error
   */
  const resourceError = (error) => {
      // 区分资源加载错误与 JS 运行时错误：
      // - 运行时错误会有 error.error（Error 对象），不应当由资源上报处理
      // - 资源加载的 event.target 是 HTMLElement（如 <img>, <link>, <script>），且 event.error 为 null
      if (error && error.error) {
          // 是 JS runtime error，交由 window.onerror / 其他错误处理器处理
          return;
      }
      const target = error === null || error === void 0 ? void 0 : error.target;
      if (!target || !(target instanceof HTMLElement)) {
          // 不是资源元素，忽略
          return;
      }
      const meta = {
          tagName: target.tagName,
          src: target.src || target.href,
          outerHTML: target.outerHTML,
      };
      // 仅在确认为资源加载失败时上报
      report(exports.ReportTypeEnum.ERROR, exports.ReportNameEnum.RESOURCE_ERROR, {
          message: `Resource load failed: ${meta.src || meta.tagName}`,
          type: "resource",
      }, meta);
  };
  /**
   * Promise 未处理的拒绝错误
   * @param event
   */
  const unhandledrejection = (event) => {
      const reason = event === null || event === void 0 ? void 0 : event.reason;
      report(exports.ReportTypeEnum.ERROR, exports.ReportNameEnum.PROMISE_ERROR, {
          message: (reason === null || reason === void 0 ? void 0 : reason.message) || String(reason),
          type: "promise",
          stack: (reason === null || reason === void 0 ? void 0 : reason.stack) || null,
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
          report(exports.ReportTypeEnum.ERROR, exports.ReportNameEnum.JS_ERROR, {
              message: (error === null || error === void 0 ? void 0 : error.message) || String(event),
              stack: error === null || error === void 0 ? void 0 : error.stack,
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
  var errorMonitor = {
      setupErrorListeners,
      disabledErrorListener,
  };

  // 保存原始的 console 方法
  let originalConsole;
  /**
   * 覆盖 console 方法来监控日志输出
   */
  function overrideConsole() {
      originalConsole = {
          log: console.log,
          warn: console.warn,
          error: console.error,
          info: console.info,
          debug: console.debug,
      };
      // 覆盖 console.log
      console.log = function (...args) {
          const logData = {
              level: "log",
              args: args,
              timestamp: Date.now(),
          };
          // 上报日志数据
          report(exports.ReportTypeEnum.EVENT, exports.ReportNameEnum.CONSOLE_LOG, logData);
          // 调用原始方法
          originalConsole.log.apply(console, args);
      };
      // 覆盖 console.warn
      console.warn = function (...args) {
          const logData = {
              level: "warn",
              args: args,
              timestamp: Date.now(),
          };
          report(exports.ReportTypeEnum.EVENT, exports.ReportNameEnum.CONSOLE_WARN, logData);
          originalConsole.warn.apply(console, args);
      };
      // 覆盖 console.error
      console.error = function (...args) {
          const logData = {
              level: "error",
              args: args,
              timestamp: Date.now(),
              stack: new Error().stack,
          };
          report(exports.ReportTypeEnum.EVENT, exports.ReportNameEnum.CONSOLE_ERROR, logData);
          originalConsole.error.apply(console, args);
      };
      // 覆盖 console.info
      console.info = function (...args) {
          const logData = {
              level: "info",
              args: args,
              timestamp: Date.now(),
          };
          report(exports.ReportTypeEnum.EVENT, exports.ReportNameEnum.CONSOLE_INFO, logData);
          originalConsole.info.apply(console, args);
      };
      // 覆盖 console.debug
      console.debug = function (...args) {
          const logData = {
              level: "debug",
              args: args,
              timestamp: Date.now(),
          };
          report(exports.ReportTypeEnum.EVENT, exports.ReportNameEnum.CONSOLE_DEBUG, logData);
          originalConsole.debug.apply(console, args);
      };
  }
  /**
   * 获取原始的 console 方法
   */
  function getOriginalConsole() {
      if (!originalConsole) {
          // throw new Error('Console methods have not been overridden yet.');
          return {
              log: console.log,
              warn: console.warn,
              error: console.error,
              info: console.info,
              debug: console.debug,
          };
      }
      return originalConsole;
  }

  const measureRequestMap = new Map(); // measure -> requestId
  // 允许的时间误差范围（毫秒）
  let TIME_TOLERANCE = 50;
  let performanceObservers;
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
          }
          else {
              capabilities.isWebView = true;
              capabilities.webViewType = "ios-webview";
          }
      }
      else if (/Android/.test(ua)) {
          if (/Chrome\/[\d.]+/.test(ua) && !/wv/.test(ua)) {
              capabilities.webViewType = "chrome";
          }
          else {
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
                  if (entry.entryType === "resource" &&
                      (entry.initiatorType === "fetch" ||
                          entry.initiatorType ===
                              "xmlhttprequest")) {
                      handleResourceTiming(entry);
                  }
              }
          });
          // 测量监听器 - 增加错误处理
          const measureObserver = new PerformanceObserver((list) => {
              try {
                  const entries = list.getEntries();
                  for (const entry of entries) {
                      if (entry.entryType === "measure" &&
                          entry.name.startsWith("api-request-")) {
                          handleApiMeasure(entry);
                      }
                  }
              }
              catch (error) {
                  OControl.warn("measureObserver error:", error);
              }
          });
          // 安全的 observe 调用
          try {
              resourceObserver.observe({ entryTypes: ["resource"] });
          }
          catch (error) {
              OControl.warn("Resource observer setup failed:", error);
          }
          try {
              measureObserver.observe({ entryTypes: ["measure"] });
          }
          catch (error) {
              OControl.warn("Measure observer setup failed:", error);
          }
          return { resourceObserver, measureObserver };
      }
      catch (error) {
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
      const processedResources = new Set();
      const processedMeasures = new Set();
      const pollPerformanceEntries = () => {
          if (!isRunning)
              return;
          try {
              // 处理资源条目
              const resources = performance.getEntriesByType("resource");
              resources.forEach((entry) => {
                  const key = `${entry.name}-${entry.startTime}`;
                  if (!processedResources.has(key) &&
                      (entry.initiatorType === "fetch" ||
                          entry.initiatorType === "xmlhttprequest")) {
                      processedResources.add(key);
                      handleResourceTiming(entry);
                  }
              });
              // 处理测量条目
              const measures = performance.getEntriesByType("measure");
              measures.forEach((entry) => {
                  const key = `${entry.name}-${entry.startTime}`;
                  if (!processedMeasures.has(key) &&
                      entry.name.startsWith("api-request-")) {
                      processedMeasures.add(key);
                      handleApiMeasure(entry);
                  }
              });
          }
          catch (error) {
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
  function handleResourceTiming(resourceEntry) {
      var _a;
      const url = resourceEntry.name;
      // 策略1：遍历所有相关的 measure，通过时间和 URL 匹配
      const allMeasures = performance.getEntriesByType("measure");
      const apiMeasures = allMeasures.filter((m) => m.name.startsWith("api-request-"));
      for (const measure of apiMeasures) {
          const requestId = measureRequestMap.get(measure.name) || ((_a = measure.detail) === null || _a === void 0 ? void 0 : _a.requestId);
          if (!requestId)
              continue;
          const metadata = requestMetadata.get(requestId);
          if (!metadata)
              continue;
          // 匹配条件：URL 相同 且 开始时间接近
          if (metadata.url === url &&
              Math.abs(measure.startTime - resourceEntry.startTime) <= TIME_TOLERANCE) {
              const performanceData = {
                  url: metadata.url,
                  type: metadata.type,
                  startTime: resourceEntry.startTime,
                  duration: resourceEntry.duration,
                  name: `${metadata.method} ${metadata.url}`,
                  requestId,
                  // 性能细节
                  dns: resourceEntry.domainLookupEnd - resourceEntry.domainLookupStart,
                  tcp: resourceEntry.connectEnd - resourceEntry.connectStart,
                  ssl: resourceEntry.secureConnectionStart > 0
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
              report(exports.ReportTypeEnum.API, exports.ReportNameEnum.API_PERFORMANCE, performanceData);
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
  function handleApiMeasure(measure) {
      var _a;
      const OControl = getOriginalConsole();
      try {
          let requestId = measureRequestMap.get(measure.name) || ((_a = measure.detail) === null || _a === void 0 ? void 0 : _a.requestId);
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
          if (!metadata)
              return;
          // 尝试匹配 resource timing
          tryMatchResourceTiming(measure, requestId, metadata);
      }
      catch (error) {
          OControl.warn("handleApiMeasure error:", error);
      }
  }
  /**
   * 尝试匹配 resource timing
   */
  function tryMatchResourceTiming(measure, requestId, metadata) {
      const findMatchingResource = () => {
          const resources = performance.getEntriesByType("resource");
          return resources.find((r) => {
              return (r.name === metadata.url &&
                  Math.abs(r.startTime - measure.startTime) <= TIME_TOLERANCE &&
                  (r.initiatorType === "fetch" || r.initiatorType === "xmlhttprequest"));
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
      }
      else {
          handleResourceTiming(resource);
      }
  }
  /**
   * 增强版请求标记 - WebView 兼容
   */
  function createRequestMark(requestId, url) {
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
          }
          catch (markError) {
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
                          const measures = performance.getEntriesByName(measureName, "measure");
                          if (measures.length > 0) {
                              measures[0].detail = { requestId, url };
                          }
                      }
                      catch (detailError) {
                          // 忽略 detail 设置失败
                      }
                  }
                  catch (error) {
                      OControl.warn("Failed to create performance measure:", error);
                  }
              },
              cleanup: () => {
                  try {
                      performance.clearMarks(startMarkName);
                      performance.clearMarks(endMarkName);
                      performance.clearMeasures(measureName);
                      measureRequestMap.delete(measureName);
                  }
                  catch (error) {
                      // 忽略清理错误
                  }
              },
          };
      }
      catch (error) {
          OControl.warn("Failed to create performance mark:", error);
          return createFallbackMark(requestId, url);
      }
  }
  /**
   * 降级标记方案 - 使用简单时间记录
   */
  function createFallbackMark(requestId, url) {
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
  function handleFallbackTiming(requestId, url, startTime, duration) {
      const metadata = requestMetadata.get(requestId);
      if (!metadata)
          return;
      // 创建基础性能数据（没有详细的网络时序）
      const performanceData = {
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
      report(exports.ReportTypeEnum.API, exports.ReportNameEnum.API_PERFORMANCE, performanceData);
      // 清理数据 - 添加 cleanup 调用
      if (metadata.performanceMark) {
          metadata.performanceMark.cleanup();
      }
      requestMetadata.delete(requestId);
  }
  function setupApiPerformanceMonitoring() {
      const capabilities = detectWebViewCapabilities();
      // 根据环境调整配置
      if (capabilities.isWebView) {
          // WebView 环境，使用更保守的配置
          TIME_TOLERANCE = 200; // 增加时间容错
      }
      performanceObservers = setupPerformanceObserver();
  }
  function disableApiPerformanceMonitoring() {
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

  var PlatformTypeEnum;
  (function (PlatformTypeEnum) {
      PlatformTypeEnum["WEB"] = "web";
      PlatformTypeEnum["H5"] = "h5";
      PlatformTypeEnum["XT_DESKTOP"] = "X-Desktop";
  })(PlatformTypeEnum || (PlatformTypeEnum = {}));

  var commonjsGlobal = typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : typeof global !== 'undefined' ? global : typeof self !== 'undefined' ? self : {};

  function getDefaultExportFromCjs (x) {
  	return x && x.__esModule && Object.prototype.hasOwnProperty.call(x, 'default') ? x['default'] : x;
  }

  var bridge = {
      default:commonjsGlobal,// for typescript
      call: function (method, args, cb) {
          var ret = '';
          if (typeof args == 'function') {
              cb = args;
              args = {};
          }
          var arg={data:args===undefined?null:args};
          if (typeof cb == 'function') {
              var cbName = 'dscb' + window.dscb++;
              window[cbName] = cb;
              arg['_dscbstub'] = cbName;
          }
          arg = JSON.stringify(arg);

          //if in webview that dsBridge provided, call!
          if(window._dsbridge){
             ret=  _dsbridge.call(method, arg);
          }else if(window._dswk||navigator.userAgent.indexOf("_dsbridge")!=-1){
             ret = prompt("_dsbridge=" + method, arg);
          }

         return  JSON.parse(ret||'{}').data
      },
      register: function (name, fun, asyn) {
          var q = asyn ? window._dsaf : window._dsf;
          if (!window._dsInit) {
              window._dsInit = true;
              //notify native that js apis register successfully on next event loop
              setTimeout(function () {
                  bridge.call("_dsb.dsinit");
              }, 0);
          }
          if (typeof fun == "object") {
              q._obs[name] = fun;
          } else {
              q[name] = fun;
          }
      },
      registerAsyn: function (name, fun) {
          this.register(name, fun, true);
      },
      hasNativeMethod: function (name, type) {
          return this.call("_dsb.hasNativeMethod", {name: name, type:type||"all"});
      },
      disableJavascriptDialogBlock: function (disable) {
          this.call("_dsb.disableJavascriptDialogBlock", {
              disable: disable !== false
          });
      }
  };

  !function () {
      if (window._dsf) return;
      var ob = {
          _dsf: {
              _obs: {}
          },
          _dsaf: {
              _obs: {}
          },
          dscb: 0,
          dsBridge: bridge,
          close: function () {
              bridge.call("_dsb.closePage");
          },
          _handleMessageFromNative: function (info) {
              var arg = JSON.parse(info.data);
              var ret = {
                  id: info.callbackId,
                  complete: true
              };
              var f = this._dsf[info.method];
              var af = this._dsaf[info.method];
              var callSyn = function (f, ob) {
                  ret.data = f.apply(ob, arg);
                  bridge.call("_dsb.returnValue", ret);
              };
              var callAsyn = function (f, ob) {
                  arg.push(function (data, complete) {
                      ret.data = data;
                      ret.complete = complete!==false;
                      bridge.call("_dsb.returnValue", ret);
                  });
                  f.apply(ob, arg);
              };
              if (f) {
                  callSyn(f, this._dsf);
              } else if (af) {
                  callAsyn(af, this._dsaf);
              } else {
                  //with namespace
                  var name = info.method.split('.');
                  if (name.length<2) return;
                  var method=name.pop();
                  var namespace=name.join('.');
                  var obs = this._dsf._obs;
                  var ob = obs[namespace] || {};
                  var m = ob[method];
                  if (m && typeof m == "function") {
                      callSyn(m, ob);
                      return;
                  }
                  obs = this._dsaf._obs;
                  ob = obs[namespace] || {};
                  m = ob[method];
                  if (m && typeof m == "function") {
                      callAsyn(m, ob);
                      return;
                  }
              }
          }
      };
      for (var attr in ob) {
          window[attr] = ob[attr];
      }
      bridge.register("_hasJavascriptMethod", function (method, tag) {
           var name = method.split('.');
           if(name.length<2) {
             return !!(_dsf[name]||_dsaf[name])
           }else {
             // with namespace
             var method=name.pop();
             var namespace=name.join('.');
             var ob=_dsf._obs[namespace]||_dsaf._obs[namespace];
             return ob&&!!ob[method]
           }
      });
  }();

  var dsbridge = bridge;

  var dsBridge = /*@__PURE__*/getDefaultExportFromCjs(dsbridge);

  var NativeAPI;
  (function (NativeAPI) {
      NativeAPI["SESSION_ID"] = "sessionId";
      NativeAPI["CLIENT_ID"] = "clientId";
  })(NativeAPI || (NativeAPI = {}));
  function call(api, params, callback) {
      const OControl = getOriginalConsole();
      if (typeof window === "undefined")
          return;
      try {
          if (dsBridge.hasNativeMethod(api)) {
              return dsBridge.call(api, params, callback);
          }
          else {
              OControl === null || OControl === void 0 ? void 0 : OControl.warn(`[logErr] 没有找到对应的Native方法: ${api}`);
          }
      }
      catch (e) {
          OControl === null || OControl === void 0 ? void 0 : OControl.error(`[logErr] call ${api} fail`, e);
      }
  }
  function getSessionId() {
      return call(NativeAPI.SESSION_ID) || "";
  }
  function getClientId() {
      return call(NativeAPI.CLIENT_ID) || "";
  }
  var jsbridge = {
      getSessionId,
      getClientId,
      call,
  };

  var OSTypeEnum;
  (function (OSTypeEnum) {
      OSTypeEnum["IOS"] = "ios";
      OSTypeEnum["ANDROID"] = "android";
      OSTypeEnum["MAC"] = "mac";
      OSTypeEnum["WINDOWS"] = "windows";
      OSTypeEnum["UNKNOWN"] = "unknown";
  })(OSTypeEnum || (OSTypeEnum = {}));

  function getDeviceInfo() {
      const ua = navigator.userAgent;
      if (!ua)
          return {};
      return {
          userAgent: ua,
          language: navigator === null || navigator === void 0 ? void 0 : navigator.language,
          os: getOS(),
      };
  }
  function getOS() {
      const ua = window.navigator.userAgent.toLowerCase();
      if (ua.includes("iphone") || ua.includes("ipad") || ua.includes("ipod")) {
          return OSTypeEnum.IOS;
      }
      if (ua.includes("android")) {
          return OSTypeEnum.ANDROID;
      }
      if (ua.includes("macintosh")) {
          return OSTypeEnum.MAC;
      }
      if (ua.includes("windows")) {
          return OSTypeEnum.WINDOWS;
      }
      return OSTypeEnum.UNKNOWN;
  }
  function isDesktop() {
      var _a, _b;
      const ua = ((_b = (_a = window === null || window === void 0 ? void 0 : window.navigator) === null || _a === void 0 ? void 0 : _a.userAgent) === null || _b === void 0 ? void 0 : _b.toLowerCase()) || "";
      if (ua.includes("xt-desktop")) {
          return true;
      }
      return false;
  }
  function getPlatform() {
      const os = getOS();
      if (os === OSTypeEnum.IOS || os === OSTypeEnum.ANDROID) {
          return PlatformTypeEnum.H5;
      }
      if (isDesktop()) {
          return PlatformTypeEnum.XT_DESKTOP;
      }
      return PlatformTypeEnum.WEB;
  }

  const _CLIENT_CODE_KEY = "__xt_client_code__";
  const generateUniqueIdentifier = function () {
      // 增强版：时间戳 + 更长随机字符串 + 计数器
      const timestamp = Date.now().toString(36);
      const random = Math.random().toString(36).substring(2, 15); // 13位随机字符
      const counter = ((Math.random() * 1000) | 0).toString(36); // 3位计数器
      return `${timestamp}-${random}-${counter}`;
  };
  const createClientCode = function () {
      let code = "";
      if (window.localStorage) {
          code = window.localStorage.getItem(_CLIENT_CODE_KEY) || "";
          if (!code) {
              code = generateUniqueIdentifier();
              window.localStorage.setItem(_CLIENT_CODE_KEY, code);
          }
      }
      return code;
  };
  const getUserId = () => {
      getUserId.userId = getUserId.userId || 0;
      // 检查是否在浏览器环境中
      if (typeof window === "undefined" || typeof document === "undefined") {
          return getUserId.userId;
      }
      try {
          var cookie = (document === null || document === void 0 ? void 0 : document.cookie) || "";
          if (getUserId.cookie === cookie)
              return getUserId.userId;
          getUserId.cookie = cookie;
          var tokenPart = cookie.split("token=")[1];
          if (!tokenPart)
              return getUserId.userId;
          getUserId.userId = JSON.parse(atob(tokenPart.split(".")[1])).userId || 0;
          return getUserId.userId;
      }
      catch (e) {
          return getUserId.userId;
      }
  };
  function getClientCode() {
      let clientCode = "";
      // 检查是否在浏览器环境中
      if (typeof window === "undefined" || typeof document === "undefined") {
          return "";
      }
      // native 优先通过 jsbridge 获取 clientId
      if (getPlatform() === PlatformTypeEnum.H5) {
          const clientId = jsbridge.getClientId();
          if (clientId) {
              return clientId;
          }
      }
      // 如果不是 H5 平台或未能从 H5 容器获取 clientId，则生成新的唯一标识符
      try {
          clientCode = document.cookie.split("clientCode=")[1].split(";")[0];
          if (!clientCode) {
              clientCode = createClientCode();
          }
      }
      catch (e) {
          clientCode = createClientCode();
      }
      return clientCode;
  }

  /**
   * 监听 fetch 请求
   */
  function overrideFetch() {
      if (!window.fetch)
          return;
      const originFetch = window.fetch;
      window.fetch = function (input, init) {
          const url = typeof input === "string" ? input : input.toString();
          const method = (init === null || init === void 0 ? void 0 : init.method) || "GET";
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
              if (metadata === null || metadata === void 0 ? void 0 : metadata.performanceMark) {
                  metadata.performanceMark.markEnd();
              }
              // 更新请求结果信息
              if (metadata) {
                  metadata.status = response.status;
                  metadata.success = response.ok;
              }
              // 上报基础成功信息（性能数据由 PerformanceObserver 处理）
              report(exports.ReportTypeEnum.API, exports.ReportNameEnum.FETCH_SUCCESS, {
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
                  report(exports.ReportTypeEnum.API, exports.ReportNameEnum.FETCH_HTTP_ERROR, {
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
              if (metadata === null || metadata === void 0 ? void 0 : metadata.performanceMark) {
                  metadata.performanceMark.markEnd();
              }
              // 更新请求结果信息
              if (metadata) {
                  metadata.success = false;
              }
              // 记录网络错误或其他异常
              report(exports.ReportTypeEnum.API, exports.ReportNameEnum.FETCH_NETWORK_ERROR, {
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
  function overrideXHR() {
      if (!window.XMLHttpRequest)
          return;
      const OriginalXHR = window.XMLHttpRequest;
      function MonitorXMLHttpRequest() {
          const xhr = new OriginalXHR();
          let url;
          let method;
          let requestId;
          let performanceMark;
          // 重写 open 方法来获取请求信息
          const originalOpen = xhr.open;
          xhr.open = function (method_, url_, ...args) {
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
              return originalOpen.apply(this, [method_, url_, ...args]);
          };
          // 重写 send 方法，记录请求体
          const originalSend = xhr.send;
          xhr.send = function (body) {
              // 记录请求参数
              xhr._requestBody = body;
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
                      report(exports.ReportTypeEnum.API, exports.ReportNameEnum.XHR_NETWORK_ERROR, Object.assign(Object.assign({}, apiInfo), { message: "Network error or request cancelled", success: false }));
                  }
                  else if (xhr.status >= 400) {
                      // HTTP 错误
                      report(exports.ReportTypeEnum.API, exports.ReportNameEnum.XHR_HTTP_ERROR, Object.assign(Object.assign({}, apiInfo), { message: `HTTP ${xhr.status}: ${xhr.statusText}`, success: false }));
                  }
                  else {
                      try {
                          // 获取请求参数
                          const requestParams = xhr._requestBody;
                          // 获取响应内容（注意：可能是文本或 json，但大多数不建议直接上报）
                          let response = undefined;
                          const [, queryString] = xhr.responseURL.split("?");
                          try {
                              response =
                                  xhr.responseType === "" || xhr.responseType === "text"
                                      ? xhr.responseText
                                      : xhr.response;
                          }
                          catch (_a) { }
                          let responseObject = undefined;
                          if (typeof response === "string" && response) {
                              try {
                                  responseObject = JSON.parse(response);
                              }
                              catch (_b) {
                                  responseObject = response;
                              }
                          }
                          report(exports.ReportTypeEnum.API, exports.ReportNameEnum.XHR_DETAIL, Object.assign(Object.assign({}, apiInfo), { requestParams, response: responseObject, queryString, success: true }));
                      }
                      catch (e) {
                          // 忽略序列化或读取异常
                      }
                      // 成功请求
                      report(exports.ReportTypeEnum.API, exports.ReportNameEnum.XHR_SUCCESS, Object.assign(Object.assign({}, apiInfo), { success: true }));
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
              report(exports.ReportTypeEnum.API, exports.ReportNameEnum.XHR_ERROR, {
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
              report(exports.ReportTypeEnum.API, exports.ReportNameEnum.XHR_TIMEOUT, {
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
          if (prop === "prototype" || prop === "name" || prop === "length")
              return;
          const desc = Object.getOwnPropertyDescriptor(OriginalXHR, prop);
          if (!desc)
              return;
          // 如果属性是不可配置且目标已有同名不可配置属性，跳过
          try {
              Object.defineProperty(MonitorXMLHttpRequest, prop, desc);
          }
          catch (e) {
              // 忽略无法定义的属性（如只读内置属性）
          }
      });
      window.XMLHttpRequest = MonitorXMLHttpRequest;
  }

  var API_TYPE;
  (function (API_TYPE) {
      API_TYPE["FETCH"] = "fetch";
      API_TYPE["XHR"] = "xhr";
  })(API_TYPE || (API_TYPE = {}));
  // 存储请求的额外信息，使用 requestId 作为 key
  const requestMetadata = new Map();
  function setupListenerApi() {
      setupApiPerformanceMonitoring();
      overrideFetch();
      overrideXHR();
  }
  // 在 restoreAPI 中清理映射
  function disableListenerApi() {
      disableApiPerformanceMonitoring();
  }
  var apiMonitor = {
      setupListenerApi,
      disableListenerApi,
  };

  const SESSION_KEY = "__xt_tracker_session_id__";
  const SESSION_EXPIRE_MINUTES = 30; // 过期时间
  function createSessionId() {
      // 优先从 H5 容器获取 sessionId
      if (PlatformTypeEnum.H5 === getPlatform()) {
          const sessionId = jsbridge.getSessionId();
          if (sessionId) {
              return sessionId;
          }
      }
      // 如果不是 H5 平台或未能从 H5 容器获取 sessionId，则生成新的唯一标识符
      return generateUniqueIdentifier();
  }
  /**
   * 创建或更新会话
   * @returns {SessionInfo} 会话信息
   */
  function createOrUpdateSession() {
      const now = Date.now();
      const sessionStr = sessionStorage.getItem(SESSION_KEY);
      let sessionData = {
          sessionId: "",
          sessionStartTime: now,
          sessionDuration: 0,
          lastActive: now,
      };
      if (sessionStr) {
          try {
              sessionData = JSON.parse(sessionStr);
              const inactiveTime = (now - sessionData.lastActive) / (1000 * 60);
              // 如果会话在过期时间内，则更新会话
              if (inactiveTime < SESSION_EXPIRE_MINUTES) {
                  sessionData.sessionDuration = now - sessionData.sessionStartTime || 0;
                  sessionData.lastActive = now;
                  localStorage.setItem(SESSION_KEY, JSON.stringify(sessionData));
                  return sessionData;
              }
          }
          catch (e) {
              // 忽略
          }
      }
      // 创建新会话，如果会话已过期也会创建新的会话
      const newSession = {
          sessionId: createSessionId(),
          sessionStartTime: now,
          sessionDuration: 0,
          lastActive: now,
      };
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(newSession));
      return newSession;
  }

  /******************************************************************************
  Copyright (c) Microsoft Corporation.

  Permission to use, copy, modify, and/or distribute this software for any
  purpose with or without fee is hereby granted.

  THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
  REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY
  AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,
  INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM
  LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR
  OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR
  PERFORMANCE OF THIS SOFTWARE.
  ***************************************************************************** */
  /* global Reflect, Promise, SuppressedError, Symbol, Iterator */


  function __awaiter(thisArg, _arguments, P, generator) {
      function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
      return new (P || (P = Promise))(function (resolve, reject) {
          function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
          function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
          function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
          step((generator = generator.apply(thisArg, _arguments || [])).next());
      });
  }

  typeof SuppressedError === "function" ? SuppressedError : function (error, suppressed, message) {
      var e = new Error(message);
      return e.name = "SuppressedError", e.error = error, e.suppressed = suppressed, e;
  };

  let lastPageUrl = window.location.href;
  function getPageInfo() {
      var _a;
      const page = {
          url: (_a = window === null || window === void 0 ? void 0 : window.location) === null || _a === void 0 ? void 0 : _a.href,
          title: document === null || document === void 0 ? void 0 : document.title,
          referrer: (document === null || document === void 0 ? void 0 : document.referrer)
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
  const beforeunloadHandler = (event) => {
      flushImmediateReports();
      apiMonitor.disableListenerApi();
      errorMonitor.disabledErrorListener();
      window.removeEventListener("beforeunload", beforeunloadHandler, true);
      window.removeEventListener("visibilitychange", visibilitychangeHandler, true);
      window.removeEventListener("blur", blurHandler, true);
      window.removeEventListener("focus", focusHandler, true);
      document.removeEventListener("click", onClick, true);
  };
  const visibilitychangeHandler = (event) => {
      report(exports.ReportTypeEnum.EVENT, exports.ReportNameEnum.VISIBILITY_CHANGE, {
          state: document.visibilityState,
      });
      if (!document.hidden) {
          flushImmediateReports();
      }
  };
  /** 上报 pv */
  const pv = function (args) {
      report(exports.ReportTypeEnum.EVENT, exports.ReportNameEnum.PAGE_VIEW, { args }, undefined, true);
  };
  /** 监控 pv 上报 */
  const pvListener = function () {
      const { history } = window || {};
      const originalPushState = history === null || history === void 0 ? void 0 : history.pushState;
      const originalReplaceState = history === null || history === void 0 ? void 0 : history.replaceState;
      if (!originalPushState || !originalReplaceState)
          return;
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
  const blurHandler = function (event) {
      report(exports.ReportTypeEnum.EVENT, exports.ReportNameEnum.TAB_CHANGE, { type: "blur" });
  };
  const focusHandler = function (event) {
      report(exports.ReportTypeEnum.EVENT, exports.ReportNameEnum.TAB_CHANGE, { type: "focus" });
  };
  const onClick = (e) => __awaiter(void 0, void 0, void 0, function* () {
      const target = e.target;
      if (!target)
          return;
      if (target === document.documentElement) {
          // target 是 html 根目录
          return;
      }
      if (target === document.body) {
          // target 是 body 元素
          return;
      }
      let outerHTML = target.outerHTML;
      if (outerHTML && outerHTML.length > 1000) {
          outerHTML = outerHTML.substring(0, 1000);
      }
      const meta = {
          tagName: target.tagName,
          id: target.id,
          className: target.className,
          outerHTML,
      };
      report(exports.ReportTypeEnum.EVENT, exports.ReportNameEnum.CLICK, e, meta);
  });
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
  var page = {
      setupListenerPage,
      getPageInfo,
      pv,
  };

  // WebSocket 连接映射，用于跟踪每个连接的状态
  const socketConnections = new Map();
  /**
   * 计算消息大小（字节）
   */
  function getMessageSize(data) {
      if (typeof data === "string") {
          return new Blob([data]).size;
      }
      if (data instanceof ArrayBuffer) {
          return data.byteLength;
      }
      if (data instanceof Blob) {
          return data.size;
      }
      return 0;
  }
  /**
   * 计算延迟
   */
  function calculateLatency(connectionData) {
      const { latencyHistory } = connectionData;
      if (latencyHistory.length === 0)
          return 0;
      const sum = latencyHistory.reduce((a, b) => a + b, 0);
      return Math.round(sum / latencyHistory.length);
  }
  /**
   * 覆盖原生 WebSocket
   */
  function overrideWebSocket() {
      if (!window.WebSocket)
          return;
      const OriginalWebSocket = window.WebSocket;
      const OControl = getOriginalConsole();
      function MonitorWebSocket(url, protocols) {
          const socketUrl = url.toString();
          const socketProtocol = Array.isArray(protocols)
              ? protocols.join(",")
              : protocols || "";
          const socketId = generateUniqueIdentifier();
          const connectStartTime = Date.now();
          // 初始化连接数据
          const connectionData = {
              url: socketUrl,
              protocol: socketProtocol,
              connectTime: connectStartTime,
              messageCount: 0,
              sentBytes: 0,
              receivedBytes: 0,
              reconnectCount: 0,
              latencyHistory: [],
          };
          // 创建原始 WebSocket 实例
          const ws = new OriginalWebSocket(url, protocols);
          const connectingInfo = Object.assign(Object.assign({}, connectionData), { readyState: ws.readyState });
          report(exports.ReportTypeEnum.SOCKET, exports.ReportNameEnum.WS_CONNECTING, connectingInfo);
          // 立即设置连接数据映射
          socketConnections.set(ws, connectionData);
          // 监听连接打开
          ws.addEventListener("open", function (event) {
              const connectTime = Date.now() - connectStartTime;
              const socketInfo = {
                  url: socketUrl,
                  protocol: socketProtocol,
                  readyState: ws.readyState,
                  connectTime,
                  duration: connectTime,
                  messageCount: 0,
                  sentBytes: 0,
                  receivedBytes: 0,
                  socketId,
              };
              report(exports.ReportTypeEnum.SOCKET, exports.ReportNameEnum.WS_CONNECT, socketInfo);
          });
          // 监听连接关闭
          ws.addEventListener("close", function (event) {
              const data = socketConnections.get(ws);
              if (data) {
                  const totalDuration = Date.now() - data.connectTime;
                  const socketInfo = {
                      url: socketUrl,
                      protocol: socketProtocol,
                      readyState: ws.readyState,
                      duration: totalDuration,
                      messageCount: data.messageCount,
                      sentBytes: data.sentBytes,
                      receivedBytes: data.receivedBytes,
                      reconnectCount: data.reconnectCount,
                      latency: calculateLatency(data),
                      // 从 CloseEvent.code 读取关闭码；若未提供则为 undefined
                      errorCode: typeof event.code === "number" ? event.code : undefined,
                      errorMessage: event.reason || getCloseReasonText(event.code),
                      socketId,
                      wasClean: event.wasClean,
                      closeCode: event.code,
                      closeReason: event.reason,
                  };
                  report(exports.ReportTypeEnum.SOCKET, exports.ReportNameEnum.WS_DISCONNECT, socketInfo);
                  socketConnections.delete(ws);
              }
          });
          // 监听消息接收
          ws.addEventListener("message", function (event) {
              const data = socketConnections.get(ws);
              if (data) {
                  const messageSize = getMessageSize(event.data);
                  data.messageCount++;
                  data.receivedBytes += messageSize;
                  // 检测 pong 响应计算延迟
                  if (event.data === "pong" && data.lastPingTime) {
                      const latency = Date.now() - data.lastPingTime;
                      data.latencyHistory.push(latency);
                      if (data.latencyHistory.length > 10) {
                          data.latencyHistory.shift();
                      }
                      data.lastPingTime = undefined;
                  }
              }
          });
          // 监听错误 - 增强错误处理
          ws.addEventListener("error", function (event) {
              const data = socketConnections.get(ws);
              // 尝试从事件中获取更多错误信息
              let errorMessage = "WebSocket connection error";
              let errorType = "connection";
              // 检查不同类型的错误
              if (ws.readyState === WebSocket.CONNECTING) {
                  errorType = "connection_failed";
                  errorMessage = "Failed to establish WebSocket connection";
              }
              else if (ws.readyState === WebSocket.OPEN) {
                  errorType = "runtime_error";
                  errorMessage = "WebSocket runtime error";
              }
              else if (ws.readyState === WebSocket.CLOSING ||
                  ws.readyState === WebSocket.CLOSED) {
                  errorType = "disconnection_error";
                  errorMessage = "WebSocket disconnection error";
              }
              // 检查网络错误
              if (navigator.onLine === false) {
                  errorType = "network_offline";
                  errorMessage = "Network is offline";
              }
              const socketInfo = {
                  url: socketUrl,
                  protocol: socketProtocol,
                  readyState: ws.readyState,
                  errorMessage,
                  errorType,
                  messageCount: (data === null || data === void 0 ? void 0 : data.messageCount) || 0,
                  sentBytes: (data === null || data === void 0 ? void 0 : data.sentBytes) || 0,
                  receivedBytes: (data === null || data === void 0 ? void 0 : data.receivedBytes) || 0,
                  reconnectCount: (data === null || data === void 0 ? void 0 : data.reconnectCount) || 0,
                  socketId,
              };
              report(exports.ReportTypeEnum.SOCKET, exports.ReportNameEnum.WS_ERROR, socketInfo);
          });
          // 重写 send 方法，添加发送错误处理
          const originalSend = ws.send.bind(ws);
          ws.send = function (data) {
              try {
                  const connectionData = socketConnections.get(ws);
                  // 检查连接状态
                  if (ws.readyState !== WebSocket.OPEN) {
                      throw new Error(`Cannot send message: WebSocket is ${getReadyStateText(ws.readyState)}`);
                  }
                  if (connectionData) {
                      const messageSize = getMessageSize(data);
                      connectionData.sentBytes += messageSize;
                      connectionData.messageCount++;
                      // 检测 ping 消息
                      if (data === "ping") {
                          connectionData.lastPingTime = Date.now();
                      }
                  }
                  return originalSend.call(this, data);
              }
              catch (error) {
                  // 发送失败错误处理
                  const connectionData = socketConnections.get(ws);
                  const socketInfo = {
                      url: socketUrl,
                      protocol: socketProtocol,
                      readyState: ws.readyState,
                      errorMessage: `Send message failed: ${error === null || error === void 0 ? void 0 : error.message}`,
                      errorType: "send_failed",
                      messageCount: (connectionData === null || connectionData === void 0 ? void 0 : connectionData.messageCount) || 0,
                      sentBytes: (connectionData === null || connectionData === void 0 ? void 0 : connectionData.sentBytes) || 0,
                      socketId,
                      error: error.message,
                      message: data,
                  };
                  report(exports.ReportTypeEnum.SOCKET, exports.ReportNameEnum.WS_ERROR, socketInfo);
                  // 重新抛出错误，保持原有行为
                  throw error;
              }
          };
          return ws;
      }
      // 复制静态属性
      Object.setPrototypeOf(MonitorWebSocket, OriginalWebSocket);
      MonitorWebSocket.prototype = OriginalWebSocket.prototype;
      // 安全复制静态常量
      try {
          Object.defineProperty(MonitorWebSocket, "CONNECTING", {
              value: OriginalWebSocket.CONNECTING,
              writable: false,
          });
          Object.defineProperty(MonitorWebSocket, "OPEN", {
              value: OriginalWebSocket.OPEN,
              writable: false,
          });
          Object.defineProperty(MonitorWebSocket, "CLOSING", {
              value: OriginalWebSocket.CLOSING,
              writable: false,
          });
          Object.defineProperty(MonitorWebSocket, "CLOSED", {
              value: OriginalWebSocket.CLOSED,
              writable: false,
          });
      }
      catch (e) {
          // 如果无法定义，跳过
      }
      // 安全复制其他静态属性
      Object.getOwnPropertyNames(OriginalWebSocket).forEach((prop) => {
          if (prop === "prototype" || prop === "name" || prop === "length")
              return;
          if (prop === "CONNECTING" ||
              prop === "OPEN" ||
              prop === "CLOSING" ||
              prop === "CLOSED")
              return;
          const desc = Object.getOwnPropertyDescriptor(OriginalWebSocket, prop);
          if (!desc)
              return;
          try {
              Object.defineProperty(MonitorWebSocket, prop, desc);
          }
          catch (e) {
              // 忽略无法定义的属性
          }
      });
      window.WebSocket = MonitorWebSocket;
      OControl.log("WebSocket monitoring enabled");
  }
  /**
   * 获取 WebSocket 关闭码对应的文本描述
   */
  function getCloseReasonText(code) {
      const closeCodeMap = {
          1000: "Normal Closure",
          1001: "Going Away",
          1002: "Protocol Error",
          1003: "Unsupported Data",
          1004: "Reserved",
          1005: "No Status Received",
          1006: "Abnormal Closure",
          1007: "Invalid Frame Payload Data",
          1008: "Policy Violation",
          1009: "Message Too Big",
          1010: "Mandatory Extension",
          1011: "Internal Server Error",
          1015: "TLS Handshake",
      };
      return closeCodeMap[code] || `Unknown Code: ${code}`;
  }
  /**
   * 获取 WebSocket 状态对应的文本描述
   */
  function getReadyStateText(readyState) {
      const stateMap = {
          0: "CONNECTING",
          1: "OPEN",
          2: "CLOSING",
          3: "CLOSED",
      };
      return stateMap[readyState] || `Unknown State: ${readyState}`;
  }
  /**
   * 手动上报 WebSocket 重连事件
   */
  function reportWebSocketReconnect$1(url, reconnectCount, reconnectInterval) {
      const socketInfo = {
          url,
          protocol: "",
          readyState: WebSocket.CONNECTING,
          reconnectCount,
          reconnectInterval,
      };
      report(exports.ReportTypeEnum.SOCKET, exports.ReportNameEnum.WS_RECONNECT, socketInfo);
  }
  /**
   * 上报 WebSocket 性能数据
   */
  function reportWebSocketPerformance$1() {
      for (const [ws, data] of socketConnections) {
          if (ws.readyState === WebSocket.OPEN) {
              const currentTime = Date.now();
              const totalDuration = currentTime - data.connectTime;
              const socketInfo = {
                  url: data.url,
                  protocol: data.protocol,
                  readyState: ws.readyState,
                  bufferedAmount: ws.bufferedAmount,
                  duration: totalDuration,
                  messageCount: data.messageCount,
                  sentBytes: data.sentBytes,
                  receivedBytes: data.receivedBytes,
                  reconnectCount: data.reconnectCount,
                  latency: calculateLatency(data),
              };
              report(exports.ReportTypeEnum.SOCKET, exports.ReportNameEnum.WS_PERFORMANCE, socketInfo);
          }
      }
  }
  /**
   * 清理 WebSocket 监控
   */
  function disableWebSocketMonitoring() {
      socketConnections.clear();
  }
  /**
   * 启动 WebSocket 监控
   */
  function setupWebSocketMonitoring() {
      overrideWebSocket();
      // 定期上报性能数据（可选）
      setInterval(() => {
          reportWebSocketPerformance$1();
      }, 30000); // 每30秒上报一次性能数据
  }
  var socket = {
      setupWebSocketMonitoring,
      disableWebSocketMonitoring,
      overrideWebSocket,
      reportWebSocketReconnect: reportWebSocketReconnect$1,
      reportWebSocketPerformance: reportWebSocketPerformance$1,
  };

  const initData = {
      initialized: false,
      projectName: "default",
      postUrl: config.postUrl, // 上报地址
      enableConsoleMonitor: false,
      enableSocketMonitor: false,
      env: "",
  };
  /**
   * 初始化监控
   */
  function initMonitor(initDataParam) {
      function doInit() {
          // 防止重复初始化
          if (initData.initialized)
              return;
          initData.projectName = initDataParam.projectName || "default"; // 项目名称
          initData.postUrl = initDataParam.postUrl || config.postUrl; // 上报地址
          initData.uid = initDataParam.uid || getUserId(); // 用户ID
          initData.clientId = initDataParam.clientId || getClientCode(); // 客户端ID
          initData.enableConsoleMonitor = initDataParam.enableConsoleMonitor || false;
          initData.enableSocketMonitor = initDataParam.enableSocketMonitor || false;
          initData.env = initDataParam.env || "";
          // 启用 console 监控
          if (initData.enableConsoleMonitor) {
              overrideConsole();
          }
          const OConsole = getOriginalConsole();
          // 初始化 session
          createOrUpdateSession();
          errorMonitor.setupErrorListeners(); // 错误监控开启
          apiMonitor.setupListenerApi(); // api监控
          if (initData.enableSocketMonitor) {
              socket.setupWebSocketMonitoring(); // WebSocket监控
          }
          report_default.initBeforeQueue();
          page.pv(); // 第一次进来上报 pv
          page.setupListenerPage(); // 页面交互监控
          OConsole.info("Monitor SDK version is:", config.version);
          OConsole.info("Initializing monitor with project:", initDataParam.projectName);
          initData.initialized = true;
      }
      if (document.readyState === "loading") {
          // DOM 还在加载中，等待 DOMContentLoaded
          document.addEventListener("DOMContentLoaded", doInit, { once: true });
      }
      else {
          // DOM 已经加载完成（interactive 或 complete），立即初始化
          doInit();
      }
  }
  function getMonitorInitData() {
      return initData;
  }

  /**
   * 构建监控信息
   * @param type 监控类型
   * @param name 监控名称
   * @param params 监控参数
   * @param metadata 监控元数据
   * @param immediately 是否立即上报
   */
  function buildMint(type, name, params, metadata, immediately = false) {
      const initialMonitorData = getMonitorInitData();
      const preMonitorInfo = {
          projectName: initialMonitorData.projectName || "",
          ct: Date.now(),
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          version: config.version,
          platform: getPlatform(),
          immediately,
          type,
          env: initialMonitorData.env || "",
      };
      // 更新会话信息
      preMonitorInfo.session = createOrUpdateSession(); // 更新或创建 session
      preMonitorInfo.page = page.getPageInfo(); // 获取当前页面信息
      preMonitorInfo.device = getDeviceInfo(); // 获取设备信息
      if (initialMonitorData.uid) {
          initialMonitorData.uid = getUserId();
      }
      if (initialMonitorData.clientId) {
          initialMonitorData.clientId = getClientCode();
      }
      preMonitorInfo.user = {
          uid: initialMonitorData.uid || "",
          clientId: initialMonitorData.clientId || "",
      };
      const baseEvent = {
          name,
          params,
          metadata,
      };
      if (type === exports.ReportTypeEnum.EVENT) {
          preMonitorInfo.event = baseEvent;
      }
      if (type === exports.ReportTypeEnum.PERFORMANCE) {
          preMonitorInfo.performance = Object.assign(Object.assign({}, baseEvent), { params: params });
      }
      if (type === exports.ReportTypeEnum.ERROR) {
          preMonitorInfo.error = Object.assign(Object.assign({}, baseEvent), { params: params });
      }
      if (type === exports.ReportTypeEnum.API) {
          preMonitorInfo.api = Object.assign(Object.assign({}, baseEvent), { params: params });
      }
      if (type === exports.ReportTypeEnum.SOCKET) {
          preMonitorInfo.socket = Object.assign(Object.assign({}, baseEvent), { params: params });
      }
      return preMonitorInfo;
  }

  /**
   * 移除对象中的敏感信息（如 token、authorization、password），并避免循环引用
   * @param data 需要处理的数据对象
   * @returns 处理后的对象
   */
  function sensitive(data) {
      if (!data || typeof data !== "object")
          return data;
      const cache = typeof WeakMap !== "undefined"
          ? new WeakMap()
          : new Map();
      function isSensitiveKey(lcKey) {
          // 精准与常见变体匹配（避免过度匹配普通字段）
          if (lcKey === "authorization" || lcKey === "password" || lcKey === "token")
              return true;
          if (/access[-_]?token$/.test(lcKey))
              return true; // access_token, access-token
          if (/auth(?:orization|token)?$/.test(lcKey))
              return true; // auth, authToken, authorization
          return false;
      }
      function walk(obj) {
          if (obj === null || typeof obj !== "object")
              return obj;
          // 特殊类型处理
          if (obj instanceof Date)
              return obj.toISOString();
          if (obj instanceof Error)
              return { name: obj.name, message: obj.message, stack: obj.stack };
          if (cache.has(obj))
              return cache.get(obj);
          // Map / Set 处理
          if (obj instanceof Map) {
              const o = {};
              cache.set(obj, o);
              for (const [k, v] of obj.entries()) {
                  o[k] = walk(v);
              }
              return o;
          }
          if (obj instanceof Set) {
              const arr = [];
              cache.set(obj, arr);
              for (const v of obj)
                  arr.push(walk(v));
              return arr;
          }
          const res = Array.isArray(obj) ? [] : {};
          cache.set(obj, res);
          for (const k in obj) {
              if (!Object.prototype.hasOwnProperty.call(obj, k))
                  continue;
              const val = obj[k];
              const lcKey = k.toLowerCase();
              if (isSensitiveKey(lcKey)) {
                  res[k] = "***";
                  continue;
              }
              if (lcKey === "data") {
                  // 仅当 data 是对象时才 stringify，字符串保持原样
                  if (val && typeof val === "object") {
                      try {
                          // 递归处理后再 stringify，避免未脱敏嵌套
                          res[k] = JSON.stringify(walk(val));
                      }
                      catch (e) {
                          res[k] = "[unserializable data]";
                      }
                  }
                  else {
                      res[k] = val;
                  }
                  continue;
              }
              if (val && typeof val === "object") {
                  res[k] = walk(val);
              }
              else {
                  res[k] = val;
              }
          }
          return res;
      }
      return walk(data);
  }

  const writeListConfig = {
      uidList: [],
      cidList: [],
      pathList: [],
  };
  let intervalID = 0;
  let loading = false;
  const GAP_TIME = 60000;
  const DEBUG_INFO_URL = "https://json.static-global.com/public-json-config/web/acc/debugInfo.json";
  /**
   * 自动同步白名单
   */
  const onSync = () => {
      if (intervalID)
          return;
      const OConsole = getOriginalConsole();
      if (window.localStorage.getItem("__xt_write_list_config__")) {
          const localConfig = window.localStorage.getItem("__xt_write_list_config__");
          if (localConfig) {
              Object.assign(writeListConfig, JSON.parse(localConfig));
          }
      }
      const loadList = function () {
          const url = DEBUG_INFO_URL;
          if (loading)
              return;
          loading = true;
          fetch(url, { method: "GET" })
              .then((response) => response.json())
              .then((data) => {
              writeListConfig.uidList = Array.isArray(data.uidList)
                  ? data.uidList
                  : [];
              writeListConfig.cidList = Array.isArray(data.cidList)
                  ? data.cidList
                  : [];
              writeListConfig.pathList = Array.isArray(data.pathList)
                  ? data.pathList
                  : [];
              window.localStorage.setItem("__xt_write_list_config__", JSON.stringify(writeListConfig));
          })
              .catch((error) => {
              OConsole.error("Error loading list:", error);
          })
              .finally(() => {
              loading = false;
          });
      };
      intervalID = window.setInterval(() => {
          loadList();
      }, GAP_TIME); // 每60秒同步一次
      loadList();
  };
  const closeSync = () => {
      if (intervalID) {
          clearInterval(intervalID);
          intervalID = 0;
      }
  };
  const getWriteListConfig = () => {
      const clonedConfig = JSON.parse(JSON.stringify(writeListConfig));
      return clonedConfig;
  };
  var writeList = {
      onSync,
      closeSync,
      getWriteListConfig,
      DEBUG_INFO_URL,
  };

  const reportQueue = [];
  const postSize = 7;
  let scheduleId = null;
  const scheduleGap = 3000;
  /** 上报调度 */
  const scheduleFlush = () => {
      if (scheduleId)
          return;
      scheduleId = setInterval(() => {
          flush();
      }, scheduleGap);
  };
  /**
   * 重试上报
   * @param batch
   * @param attempt
   * @returns
   */
  function retryReport(batch, attempt = 1) {
      /** 原始控制台 */
      const OControl = getOriginalConsole();
      const tryTime = 3;
      if (attempt > tryTime) {
          OControl.error("Report failed after maximum retries");
          return;
      }
      // 暂时不需要宏队列
      // const delay = Math.pow(2, attempt - 1) * 1000; // 指数退避
      // setTimeout(() => {}, delay);
      const initialMonitorData = getMonitorInitData();
      const url = initialMonitorData.postUrl || "";
      // 使用 FormData 或 URLSearchParams 避免预检
      const formData = new FormData();
      formData.append("data", JSON.stringify(batch));
      window === null || window === void 0 ? void 0 : window.fetch(url, {
          method: "POST",
          body: formData, // 不设置 Content-Type, 让浏览器自动处理
          keepalive: true,
      }).catch((error) => {
          OControl.error(`Report retry ${attempt} failed:`, error);
          retryReport(batch, attempt + 1);
      });
  }
  function postQueue(batch) {
      /** 原始控制台 */
      const OControl = getOriginalConsole();
      const initialMonitorData = getMonitorInitData();
      const url = initialMonitorData.postUrl || "";
      if (!url || (batch === null || batch === void 0 ? void 0 : batch.length) === 0) {
          return;
      }
      for (const item of batch || []) {
          // 补全项目信息
          item.projectName = initialMonitorData === null || initialMonitorData === void 0 ? void 0 : initialMonitorData.projectName;
          item.env = initialMonitorData === null || initialMonitorData === void 0 ? void 0 : initialMonitorData.env;
      }
      if (navigator === null || navigator === void 0 ? void 0 : navigator.sendBeacon) {
          const blob = new Blob([JSON.stringify(batch)], {
              type: "text/plain",
          });
          navigator.sendBeacon(url, blob);
      }
      else {
          // 使用 FormData 或 URLSearchParams 避免预检
          const formData = new FormData();
          formData.append("data", JSON.stringify(batch));
          window === null || window === void 0 ? void 0 : window.fetch(url, {
              method: "POST",
              body: formData, // 不设置 Content-Type, 让浏览器自动处理
              keepalive: true,
          }).catch((error) => {
              OControl.error("Report failed:", error);
              // 方案1 - 使用重试机制
              retryReport(batch);
              // if (immediately) {
              //   retryReport(batch);
              // } else {
              //   // 方案2 - 重新加入队列, 准备重试
              //   reportQueue.unshift(...batch);
              //   scheduleFlush();
              // }
          });
      }
  }
  /**
   * 推送上报
   * @param immediately
   * @returns
   */
  function flush(immediately = false) {
      /** 没有初始化不能上报 */
      const monitorInitData = getMonitorInitData();
      const { initialized } = monitorInitData || {};
      if (!initialized)
          return;
      /** 原始控制台 */
      const OControl = getOriginalConsole();
      if (immediately) {
          const needPostLength = reportQueue.length;
          OControl.debug("[Mint]", "立即上报", needPostLength, "条数据");
          while (reportQueue.length > 0) {
              let batch = reportQueue.splice(0, postSize);
              postQueue(batch);
          }
      }
      else {
          let batch = reportQueue.splice(0, postSize);
          postQueue(batch);
      }
  }
  /**
   * 上报监控信息
   * @param type 监控类型
   * @param name 监控名称
   * @param params 监控参数
   * @param metadata 监控元数据
   * @param immediately 是否立即上报
   */
  function report(type = exports.ReportTypeEnum.EVENT, name, params, metadata, immediately = false) {
      var _a, _b;
      // 判断类型, 如果类型不对不上报
      if (!Object.values(exports.ReportTypeEnum).includes(type)) {
          console.warn(`[Mint] report type ${type} is not supported`);
          return;
      }
      /** 没有初始化不能上报 */
      const monitorInitData = getMonitorInitData();
      /** 过滤上报接口本身的来源 */
      if ((type === exports.ReportTypeEnum.API || type === exports.ReportTypeEnum.ERROR) &&
          (params === null || params === void 0 ? void 0 : params.url) === monitorInitData.postUrl) {
          return;
      }
      if ((params === null || params === void 0 ? void 0 : params.url) === writeList.DEBUG_INFO_URL) {
          return;
      }
      // 检查白名单上报 response 详情
      if (name === exports.ReportNameEnum.XHR_DETAIL) {
          if (!params || !params.response)
              return;
          const { uid = 0, clientId = "" } = getMonitorInitData();
          const { uidList, cidList, pathList } = writeList.getWriteListConfig();
          const interDebugIds = [
              7514700383137, 8244873495780, 781988869620, 8402971001641, 8402981946048,
          ];
          // 只要在 uidList 或 cidList 白名单, 直接允许上报
          if (uidList.includes(Number(uid)) ||
              cidList.includes(clientId) ||
              interDebugIds.includes(Number(uid))) ;
          else if (pathList.length > 0) {
              // 不在白名单, 检查路径白名单
              const drp = (_b = (_a = params === null || params === void 0 ? void 0 : params.response) === null || _a === void 0 ? void 0 : _a.config) === null || _b === void 0 ? void 0 : _b.url;
              if (!drp)
                  return;
              const matched = pathList.some((p) => drp.endsWith(p));
              // OConsole.log("[Mint]", pathList, "drp:", drp, "matched:", matched);
              if (!matched)
                  return;
              // 允许上报
          }
          else {
              // 不在任何白名单且没有路径白名单, 直接跳过
              return;
          }
      }
      // 构建监控信息
      const preMonitorInfo = buildMint(type, name, params, metadata, immediately);
      /** 数据脱敏 */
      const monitorInfo = type === exports.ReportTypeEnum.PERFORMANCE
          ? preMonitorInfo
          : sensitive(preMonitorInfo);
      if (immediately) {
          postQueue([monitorInfo]);
      }
      else {
          reportQueue.push(monitorInfo);
          scheduleFlush();
      }
  }
  /**
   * 在初始化后检查上报列表
   * 例如 web - vitals 在初始化之前就开始积攒上报数据了, 所以这里需要在初始化后进行一次检查
   */
  function initBeforeQueue() {
      const monitorInitData = getMonitorInitData();
      const { initialized } = monitorInitData || {};
      if (!initialized)
          return;
      reportQueue.forEach((item) => {
          // 进行上报检查
          item.projectName = monitorInitData === null || monitorInitData === void 0 ? void 0 : monitorInitData.projectName;
          item.env = monitorInitData === null || monitorInitData === void 0 ? void 0 : monitorInitData.env;
      });
  }
  /** 立刻上报 */
  function flushImmediateReports() {
      /** 没有初始化不能上报 */
      const OControl = getOriginalConsole();
      if (OControl) {
          OControl.warn("[Mint] Immediate flush triggered");
      }
      stopSchedule();
      flush(true);
  }
  /** 停止上报调度 */
  function stopSchedule() {
      if (scheduleId) {
          clearInterval(scheduleId);
      }
      scheduleId = null;
  }
  var report_default = {
      initBeforeQueue,
  };

  const reportWebSocketPerformance = socket.reportWebSocketPerformance;
  const reportWebSocketReconnect = socket.reportWebSocketReconnect;
  function reportEvent(name, params = {}, metadata = {}, immediate = false) {
      report(exports.ReportTypeEnum.EVENT, name, params, metadata, immediate);
  }
  // 自动同步白名单配置
  writeList.onSync();

  exports.initMonitor = initMonitor;
  exports.report = report;
  exports.reportEvent = reportEvent;
  exports.reportWebSocketPerformance = reportWebSocketPerformance;
  exports.reportWebSocketReconnect = reportWebSocketReconnect;

}));
//# sourceMappingURL=index.umd.js.map
