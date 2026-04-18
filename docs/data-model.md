# 数据模型

## 上报类型枚举 (`ReportTypeEnum`)

| 值            | 说明            |
| ------------- | --------------- |
| `event`       | 通用事件        |
| `error`       | 异常/错误       |
| `performance` | Web Vitals 性能 |
| `api`         | HTTP 请求相关   |
| `web-socket`  | WebSocket 相关  |

## 上报事件名枚举 (`ReportNameEnum`)

### API 类（type = `api`）

| 事件名              | 说明                |
| ------------------- | ------------------- |
| `fetch_success`     | Fetch 请求成功      |
| `fetch_http_error`  | Fetch HTTP 错误     |
| `fetch_network_error` | Fetch 网络错误    |
| `xhr_success`       | XHR 请求成功        |
| `xhr_http_error`    | XHR HTTP 错误       |
| `xhr_network_error` | XHR 网络错误        |
| `xhr_error`         | XHR 通用错误        |
| `xhr_timeout`       | XHR 请求超时        |
| `xhr_detail`        | XHR 请求详情（白名单） |
| `api_performance`   | API 性能数据        |

### 错误类（type = `error`）

| 事件名           | 说明                    |
| ---------------- | ----------------------- |
| `js_error`       | JavaScript 运行时错误   |
| `resource_error` | 资源加载失败            |
| `promise_error`  | 未处理的 Promise 拒绝   |

### 页面交互类（type = `event`）

| 事件名              | 说明             |
| ------------------- | ---------------- |
| `click`             | 用户点击         |
| `visibility_change` | 页面可见性变化   |
| `page_view`         | 页面浏览（PV）   |
| `tab_change`        | Tab 切换         |

### 性能类（type = `performance`）

| 事件名      | 说明               |
| ----------- | ------------------ |
| `web_vital` | Web Vitals 核心指标 |

### WebSocket 类（type = `web-socket`）

| 事件名           | 说明               |
| ---------------- | ------------------ |
| `ws_connecting`  | 连接中             |
| `ws_connect`     | 已连接             |
| `ws_disconnect`  | 已断开             |
| `ws_error`       | 连接错误           |
| `ws_reconnect`   | 重连               |
| `ws_performance` | WebSocket 性能数据 |
| `ws_send_error`  | 发送消息失败       |

### Console 类（type = `event`）

| 事件名          | 说明            |
| --------------- | --------------- |
| `console_error` | console.error   |
| `console_warn`  | console.warn    |
| `console_info`  | console.info    |
| `console_debug` | console.debug   |
| `console_log`   | console.log     |

---

## 上报总结构 (`MonitorInfo`)

每条上报数据的完整结构：

```typescript
interface MonitorInfo {
  projectName: string;      // 项目名称
  platform: string;         // 平台 (web / h5 / X-Desktop)
  ct: number;               // 客户端时间戳 (ms)
  timezone: string;         // 时区 (如 "Asia/Shanghai")
  version: string;          // SDK 版本号
  type: string;             // 上报类型 (ReportTypeEnum)
  env?: string;             // 运行环境
  immediately?: boolean;    // 是否立即上报

  // 上下文信息
  page?: PageInfo;          // 当前页面信息
  session?: SessionInfo;    // 会话信息
  user?: UserInfo;          // 用户信息
  device?: DeviceInfo;      // 设备信息
  geo?: GeoInfo;            // 地理位置信息

  // 数据载荷（根据 type 填充对应字段）
  event?: EventInfo;        // type = event
  error?: ErrorEventInfo;   // type = error
  api?: ApiEventInfo;       // type = api
  performance?: PerfEventInfo; // type = performance
  socket?: SocketEventInfo; // type = web-socket
}
```

## 上下文子结构

### PageInfo

```typescript
interface PageInfo {
  url: string;       // 当前页面 URL
  title: string;     // 页面标题
  referrer: string;  // 来源页面（或上一个 SPA 路由）
}
```

### SessionInfo

```typescript
interface SessionInfo {
  sessionId: string;        // 会话唯一标识
  sessionStartTime: number; // 会话开始时间 (ms)
  sessionDuration: number;  // 会话持续时长 (ms)
  lastActive: number;       // 最后活跃时间 (ms)
}
```

### UserInfo

```typescript
interface UserInfo {
  uid: string;       // 用户 ID
  clientId: string;  // 客户端唯一标识
}
```

### DeviceInfo

```typescript
interface DeviceInfo {
  userAgent: string;  // 浏览器 UA
  language: string;   // 浏览器语言
  os: string;         // 操作系统 (ios/android/mac/windows/unknown)
}
```

## 数据载荷子结构

### EventInfo（基础事件）

```typescript
interface EventInfo {
  name: string;                   // 事件名称
  params?: Record<string, any>;   // 事件参数
  metadata?: Record<string, any>; // 元数据
}
```

### ApiInfo（API 性能）

```typescript
interface ApiInfo {
  url: string;             // 请求地址
  type: string;            // fetch / xhr
  duration: number;        // 总耗时 (ms)
  startTime: number;       // 开始时间
  name: string;            // "GET https://..."
  requestId?: string;      // 请求唯一标识
  status?: number;         // HTTP 状态码
  success?: boolean;       // 是否成功

  // PerformanceResourceTiming 细分
  dns?: number;            // DNS 查询耗时
  tcp?: number;            // TCP 连接耗时
  ssl?: number;            // SSL 握手耗时
  ttfb?: number;           // 首字节时间
  responseTime?: number;   // 响应时间
  transferSize?: number;   // 传输大小 (bytes)
  encodedBodySize?: number;
  decodedBodySize?: number;
}
```

### ErrorInfo（错误信息）

```typescript
interface ErrorInfo {
  name: string;      // 错误名称
  type: string;      // javascript / resource / promise
  message?: string;  // 错误描述
  stack?: string;    // 错误堆栈
}
```

### SocketInfo（WebSocket 信息）

```typescript
interface SocketInfo {
  url: string;               // WebSocket 地址
  protocol: string;          // 使用的协议
  readyState: number;        // 连接状态
  connectTime?: number;      // 连接耗时 (ms)
  duration?: number;         // 连接持续时间 (ms)
  messageCount?: number;     // 消息数量
  sentBytes?: number;        // 发送字节数
  receivedBytes?: number;    // 接收字节数
  reconnectCount?: number;   // 重连次数
  latency?: number;          // 平均延迟 (ms)
  errorMessage?: string;     // 错误描述
  errorCode?: number;        // 错误码
  closeCode?: number;        // 关闭码
  closeReason?: string;      // 关闭原因
  wasClean?: boolean;        // 是否正常关闭
}
```
