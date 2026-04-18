# 快速接入

## 安装

```bash
npm install monitor-sdk
# 或
yarn add monitor-sdk
```

## 初始化

```typescript
import { initMonitor } from 'monitor-sdk';

initMonitor({
  projectName: 'my-project',          // 必填：项目名称
  postUrl: 'https://your-trace.com',   // 上报地址（不传则使用默认地址）
  uid: '12345',                        // 用户 ID（可选，不传则从 cookie 解析）
  clientId: 'abc-def',                 // 客户端 ID（可选，不传则自动生成）
  env: 'production',                   // 环境标识（可选）
  enableConsoleMonitor: false,         // 是否监控 console 输出（默认 false）
  enableSocketMonitor: false,          // 是否监控 WebSocket（默认 false）
});
```

> `initMonitor` 会自动等待 `DOMContentLoaded`，可以在 `<head>` 中安全调用。SDK 内部有防重复初始化保护。

## 初始化参数

| 参数                   | 类型      | 必填 | 默认值        | 说明                        |
| ---------------------- | --------- | ---- | ------------- | --------------------------- |
| `projectName`          | `string`  | 是   | `'default'`   | 项目名称，用于区分不同项目  |
| `postUrl`              | `string`  | 否   | 内置默认地址  | 数据上报的服务端地址        |
| `uid`                  | `string`  | 否   | cookie 解析   | 用户 ID                    |
| `clientId`             | `string`  | 否   | 自动生成      | 客户端唯一标识              |
| `env`                  | `string`  | 否   | `''`          | 当前运行环境（如 prod/dev） |
| `enableConsoleMonitor` | `boolean` | 否   | `false`       | 是否拦截 console 并上报     |
| `enableSocketMonitor`  | `boolean` | 否   | `false`       | 是否监控 WebSocket 连接     |

## 导出 API

### `initMonitor(config)`

初始化 SDK，开启所有监控能力。

### `report(type, name, params?, metadata?, immediately?)`

手动上报自定义数据。

```typescript
import { report, ReportTypeEnum } from 'monitor-sdk';

report(
  ReportTypeEnum.EVENT,      // 上报类型
  'custom_event',            // 事件名
  { key: 'value' },          // 参数
  { extra: 'info' },         // 元数据
  false                      // 是否立即上报（默认 false，进入队列）
);
```

### `reportEvent(name, params?, metadata?, immediately?)`

`report` 的便捷封装，类型固定为 `EVENT`。

```typescript
import { reportEvent } from 'monitor-sdk';

reportEvent('button_click', { buttonId: 'submit' });
```

### `reportWebSocketPerformance(data)`

手动上报 WebSocket 性能数据。

### `reportWebSocketReconnect(data)`

手动上报 WebSocket 重连信息。

### 枚举

```typescript
import { ReportTypeEnum, ReportNameEnum } from 'monitor-sdk';

// ReportTypeEnum: event | error | performance | api | web-socket
// ReportNameEnum: 37 种具体事件名，详见数据模型文档
```

## UMD 方式接入

通过 `<script>` 标签引入：

```html
<script src="dist/index.umd.js"></script>
<script>
  MonitorSDK.initMonitor({
    projectName: 'my-project',
    postUrl: 'https://your-trace.com',
  });
</script>
```

## 初始化后自动生效的能力

初始化后，以下监控会自动启动，**无需额外代码**：

| 能力             | 说明                                             |
| ---------------- | ------------------------------------------------ |
| JS 错误监控      | `window.onerror` 捕获运行时错误                  |
| 资源错误监控     | `window.addEventListener('error')` 捕获资源加载失败 |
| Promise 异常监控 | `unhandledrejection` 捕获未处理的 Promise 拒绝    |
| Fetch 监控       | 覆写 `window.fetch`，采集请求状态与性能           |
| XHR 监控         | 覆写 `XMLHttpRequest`，采集请求状态与性能          |
| API 性能采集     | `PerformanceObserver` 关联 Resource Timing        |
| PV 上报          | 自动上报页面浏览，hook `pushState`/`replaceState` |
| 点击追踪         | 监听 `document.click` 事件                       |
| 页面可见性       | 监听 `visibilitychange` / `blur` / `focus`        |
| 页面卸载处理     | `beforeunload` 时刷新上报队列                     |
| 白名单同步       | 每 60 秒从远端拉取上报白名单配置                  |
