# 监控能力详解

## 1. 错误监控 (`monitor/error.ts`)

覆盖三类浏览器错误：

### JS 运行时错误

- 实现：覆写 `window.onerror`
- 上报名称：`js_error`
- 采集字段：`message` / `stack` / `source` / `lineno` / `colno`

### 资源加载错误

- 实现：`window.addEventListener('error', handler, true)` — 使用捕获阶段
- 上报名称：`resource_error`
- 采集字段：`tagName` / `src` / `outerHTML`
- 区分逻辑：通过判断 `event.error` 是否为 null 来区分 JS 错误和资源错误

### Promise 未处理拒绝

- 实现：监听 `unhandledrejection` 事件
- 上报名称：`promise_error`
- 采集字段：`message` / `stack`

### 生命周期

```
setupErrorListeners()     → 开启所有监听
disabledErrorListener()   → 关闭所有监听（页面卸载时调用）
```

---

## 2. API 监控 (`monitor/api/`)

通过覆写原生 `Fetch` 和 `XMLHttpRequest` 拦截所有 HTTP 请求。

### Fetch 监控 (`override.ts`)

覆写 `window.fetch`，在请求前后注入监控逻辑：

| 阶段   | 上报名称              | 触发条件              |
| ------ | --------------------- | --------------------- |
| 成功   | `fetch_success`       | `response.ok === true` |
| HTTP 错误 | `fetch_http_error` | `response.ok === false` |
| 网络错误 | `fetch_network_error` | `catch` 到异常        |

### XHR 监控 (`override.ts`)

覆写 `XMLHttpRequest` 的 `open` / `send` 方法，监听 `readystatechange`：

| 阶段     | 上报名称              | 触发条件             |
| -------- | --------------------- | -------------------- |
| 成功     | `xhr_success`         | `status < 400`       |
| HTTP 错误 | `xhr_http_error`     | `status >= 400`      |
| 网络错误 | `xhr_network_error`   | `status === 0`       |
| 详细信息 | `xhr_detail`          | 在白名单内的请求     |

### API 性能采集 (`performance.ts`)

通过 `PerformanceObserver` 监听 `resource` 和 `measure` 条目，关联请求 ID：

```
请求发起 → mark('api-start-{id}')
请求完成 → mark('api-end-{id}') → measure('api-request-{id}')
                                         │
           PerformanceObserver ──────────┘
                  │
           匹配 ResourceTiming（URL + 时间范围）
                  │
           上报 api_performance，包含：
           dns / tcp / ssl / ttfb / responseTime / transferSize
```

**WebView 降级方案**：当 `PerformanceObserver` 不可用时，自动切换为定时轮询（1 秒间隔）`performance.getEntriesByType()` 获取性能数据。

### 请求关联机制

所有请求在发起时生成唯一 `requestId`，存储在 `requestMetadata` Map 中，性能数据通过此 ID 与请求元数据关联。

---

## 3. WebSocket 监控 (`monitor/socket.ts`)

通过覆写原生 `WebSocket` 构造函数实现全生命周期监控。

### 监控事件

| 上报名称         | 触发时机              | 采集数据                        |
| ---------------- | --------------------- | ------------------------------- |
| `ws_connecting`  | WebSocket 创建时      | url / protocol / readyState     |
| `ws_connect`     | `open` 事件触发       | connectTime / duration          |
| `ws_disconnect`  | `close` 事件触发      | duration / messageCount / bytes / closeCode / closeReason |
| `ws_error`       | `error` 事件触发      | errorType / errorMessage        |
| `ws_send_error`  | `send()` 调用失败     | error / message                 |
| `ws_reconnect`   | 手动调用上报          | reconnectCount                  |
| `ws_performance` | 手动调用上报          | latency / messageCount / bytes  |

### 延迟计算

通过 ping/pong 消息机制计算延迟：
- 发送 `"ping"` 时记录 `lastPingTime`
- 收到 `"pong"` 时计算延迟差值
- 保留最近 10 条延迟记录，取平均值

### 错误分类

根据 `readyState` 自动判断错误类型：

| readyState   | errorType             |
| ------------ | --------------------- |
| CONNECTING   | `connection_failed`   |
| OPEN         | `runtime_error`       |
| CLOSING/CLOSED | `disconnection_error` |
| 离线状态     | `network_offline`     |

---

## 4. 页面交互监控 (`monitor/interaction/page.ts`)

### PV（页面浏览）

- 初始化时上报首次 PV（`immediately: true`）
- Hook `history.pushState` / `history.replaceState`，SPA 路由变化时自动上报
- `replaceState` 仅在 URL 实际变化时上报（去重）

### 点击追踪

- 全局 `document.addEventListener('click', handler, true)` 捕获阶段监听
- 排除 `<html>` 和 `<body>` 元素的点击
- 采集：`tagName` / `id` / `className` / `outerHTML`（截断至 1000 字符）

### 页面可见性

- 监听 `visibilitychange`：上报可见状态变化
- 监听 `blur` / `focus`：上报 Tab 切换

### 页面卸载

- `beforeunload` 时：
  1. 立即刷新上报队列
  2. 关闭 API 性能监听
  3. 关闭错误监听
  4. 移除所有事件监听器

---

## 5. Console 监控 (`monitor/interaction/console.ts`)

> 需要 `enableConsoleMonitor: true` 才会启用

覆写 `console.log / warn / error / info / debug`，每次调用时：
1. 构建 `ConsoleLogData`（level / args / timestamp / stack）
2. 通过 `report()` 上报
3. 调用原始 `console` 方法，保持控制台正常输出

SDK 内部通过 `getOriginalConsole()` 始终使用原始 console，避免递归上报。

---

## 6. Web Vitals 性能指标 (`monitor/interaction/preformance.ts`)

基于 `web-vitals` 库采集五大核心指标：

| 指标 | 名称              | 含义                   |
| ---- | ----------------- | ---------------------- |
| CLS  | 累积布局偏移      | 页面视觉稳定性         |
| FCP  | 首次内容绘制      | 首次渲染内容的时间     |
| LCP  | 最大内容绘制      | 最大可见元素渲染时间   |
| TTFB | 首字节时间        | 服务器响应速度         |
| INP  | 交互到下一帧绘制  | 页面交互响应性         |

所有指标统一以 `web_vital` 名称上报，使用 `ReportTypeEnum.PERFORMANCE` 类型。

---

## 7. 白名单机制 (`monitor/write-list.ts`)

控制 XHR 详情（`xhr_detail`）的上报范围，避免大量请求响应体占用带宽：

### 配置来源

从远端 JSON 文件 `debugInfo.json` 自动同步（每 60 秒一次），本地 `localStorage` 缓存。

### 名单结构

```typescript
{
  uidList: number[];   // 允许上报的用户 ID 列表
  cidList: string[];   // 允许上报的客户端 ID 列表
  pathList: string[];  // 允许上报的请求路径后缀列表
}
```

### 判断逻辑

```
用户 UID 在 uidList 中？ → 允许上报
客户端 ID 在 cidList 中？ → 允许上报
请求路径匹配 pathList？  → 允许上报
以上都不满足？          → 跳过上报
```

---

## 8. JSBridge 通信 (`jsbridge/index.ts`)

通过 `dsbridge` 库与 Native 端通信，仅在 H5（WebView）平台使用：

| API 名称    | 用途                 |
| ----------- | -------------------- |
| `sessionId` | 获取 Native 端会话 ID |
| `clientId`  | 获取 Native 端客户端 ID |

调用前会通过 `dsBridge.hasNativeMethod()` 检查方法是否存在，安全降级。
