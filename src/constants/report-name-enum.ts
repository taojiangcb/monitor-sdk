export enum ReportNameEnum {
  // api 相关
  FETCH_SUCCESS = "fetch_success", // Fetch 请求成功
  FETCH_HTTP_ERROR = "fetch_http_error", // Fetch 请求 HTTP 错误
  FETCH_NETWORK_ERROR = "fetch_network_error", // Fetch 请求网络错误
  XHR_SUCCESS = "xhr_success", // XHR 请求成功
  XHR_HTTP_ERROR = "xhr_http_error", // XHR 请求 HTTP 错误
  XHR_NETWORK_ERROR = "xhr_network_error", // XHR 请求网络错误
  XHR_ERROR = "xhr_error", // XHR 请求错误
  XHR_TIMEOUT = "xhr_timeout", // XHR 请求超时
  XHR_DETAIL = "xhr_detail", // XHR 请求详细信息
  API_PERFORMANCE = "api_performance", // API 性能监控

  // 错误相关
  JS_ERROR = "js_error", // JS 错误
  RESOURCE_ERROR = "resource_error", // 资源错误
  PROMISE_ERROR = "promise_error", // Promise 错误

  // 页面相关
  CLICK = "click", // 用户点击追踪
  VISIBILITY_CHANGE = "visibility_change", // 可见性变化
  PAGE_VIEW = "page_view", // 页面浏览
  TAB_CHANGE = "tab_change", // 标签页切换
  WEB_VITAL = "web_vital", // Web 重要指标

  // WebSocket 相关
  WS_CONNECTING = "ws_connecting", // WebSocket 连接中
  WS_CONNECT = "ws_connect", // WebSocket 连接
  WS_DISCONNECT = "ws_disconnect", // WebSocket 断开
  WS_ERROR = "ws_error", // WebSocket 错误
  // WS_MESSAGE = 'ws_message', // WebSocket 消息
  WS_RECONNECT = "ws_reconnect", // WebSocket 重连
  WS_PERFORMANCE = "ws_performance", // WebSocket 性能监控
  WS_SEND_ERROR = "ws_send_error", // WebSocket 发送错误
  // WS_MESSAGE_ERROR = 'ws_message_error', // WebSocket 消息错误
  // WS_MESSAGE_PARSE_ERROR = 'ws_message_parse_error', // WebSocket 消息解析错误

  // 控制台相关 event 类型
  CONSOLE_ERROR = "console_error", // console.error 错误
  CONSOLE_WARN = "console_warn", // console.warn 警告
  CONSOLE_INFO = "console_info", // console.info 信息
  CONSOLE_DEBUG = "console_debug", // console.debug 信息
  CONSOLE_LOG = "console_log", // console.log 信息
}

export default ReportNameEnum;
