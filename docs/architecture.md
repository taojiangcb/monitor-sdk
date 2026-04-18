# 整体架构

## 技术栈

| 项目       | 技术                   |
| ---------- | ---------------------- |
| 语言       | TypeScript 5.x        |
| 打包       | Rollup 4 + Gulp 4     |
| 输出格式   | CJS / ESM / UMD       |
| 运行时依赖 | `web-vitals`、`dsbridge` |
| UMD 全局名 | `MonitorSDK`           |

## 目录结构

```
src/
├── index.ts                  # SDK 入口，导出公共 API
├── config.ts                 # 全局配置（上报地址、版本号、运行模式）
│
├── constants/                # 枚举常量
│   ├── os-type-enum.ts       # 操作系统类型 (ios/android/mac/windows)
│   ├── platform-type-enum.ts # 平台类型 (web/h5/X-Desktop)
│   ├── report-name-enum.ts   # 上报事件名（37 种）
│   └── report-type-enum.ts   # 上报大类 (event/error/performance/api/web-socket)
│
├── core/                     # 核心逻辑
│   ├── init.ts               # 初始化入口，串联所有监控模块
│   ├── identity.ts           # 用户/客户端标识（uid、clientCode）
│   ├── session.ts            # 会话管理（30 分钟过期，sessionStorage 持久化）
│   ├── device.ts             # 设备信息 & 平台检测
│   ├── sensitive.ts          # 敏感字段脱敏（token/password/authorization）
│   └── report/
│       ├── buildMonitor.ts   # 构建标准化 MonitorInfo 上报结构体
│       └── report.ts         # 批量上报引擎（队列、定时刷新、sendBeacon、重试）
│
├── define-objects/           # TypeScript 接口定义
│   ├── monitor-info.ts       # 上报总结构 MonitorInfo
│   ├── api-info.ts           # API 性能数据
│   ├── error-info.ts         # 错误数据
│   ├── event-info.ts         # 通用事件数据
│   ├── performance-info.ts   # Web Vitals 性能数据
│   ├── socket-info.ts        # WebSocket 数据
│   ├── session-info.ts       # 会话数据
│   ├── page-info.ts          # 页面信息
│   ├── device-info.ts        # 设备信息
│   ├── user-info.ts          # 用户信息
│   └── geo-info.ts           # 地理位置信息
│
├── jsbridge/
│   └── index.ts              # 通过 DSBridge 与 Native 通信（获取 sessionId/clientId）
│
└── monitor/                  # 各监控模块实现
    ├── error.ts              # 错误监控（JS 错误 / 资源加载 / Promise 拒绝）
    ├── socket.ts             # WebSocket 监控（覆写原生 WebSocket）
    ├── write-list.ts         # 白名单配置（控制 XHR 详情上报范围）
    ├── api/
    │   ├── index.ts          # API 监控入口
    │   ├── override.ts       # 覆写 Fetch & XHR
    │   └── performance.ts    # API 性能采集（PerformanceObserver + 降级轮询）
    └── interaction/
        ├── console.ts        # Console 日志监控（覆写 log/warn/error/info/debug）
        ├── page.ts           # 页面交互监控（PV、点击、可见性、Tab 切换）
        └── preformance.ts    # Web Vitals 采集（CLS/FCP/LCP/TTFB/INP）
```

## 模块关系图

```
┌──────────────────────────────────────────────────────────┐
│                    SDK 入口 (index.ts)                    │
│  导出: initMonitor / report / reportEvent / WS 相关       │
└──────────────────────┬───────────────────────────────────┘
                       │
              ┌────────▼────────┐
              │   initMonitor   │  ← 统一初始化入口
              └────────┬────────┘
                       │
        ┌──────────────┼──────────────────────┐
        ▼              ▼                      ▼
  ┌───────────┐  ┌───────────┐         ┌───────────┐
  │  session   │  │  identity │         │  device   │
  │  管理      │  │  标识     │         │  检测     │
  └───────────┘  └───────────┘         └───────────┘
        │              │                      │
        └──────────────┼──────────────────────┘
                       │
        ┌──────────────┼──────────────────────────┐
        │              │              │            │
        ▼              ▼              ▼            ▼
  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐
  │  Error   │  │   API    │  │  Socket  │  │  Page    │
  │  Monitor │  │  Monitor │  │  Monitor │  │  交互    │
  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────┬─────┘
       │              │              │              │
       └──────────────┴──────────────┴──────────────┘
                       │
              ┌────────▼────────┐
              │  report 引擎    │  ← 统一上报出口
              │  (批量+重试)    │
              └────────┬────────┘
                       │
              ┌────────▼────────┐
              │  sendBeacon /   │
              │  fetch POST     │
              └─────────────────┘
```

## 初始化流程

```
initMonitor(config)
    │
    ├── 等待 DOMContentLoaded（如果 DOM 还在 loading）
    │
    ├── 1. 设置项目配置（projectName / postUrl / uid / clientId / env）
    ├── 2. createOrUpdateSession()          → 创建或恢复会话
    ├── 3. overrideConsole()                → [可选] 覆写 console
    ├── 4. errorMonitor.setupErrorListeners()   → 开启错误监控
    ├── 5. apiMonitor.setupListenerApi()        → 覆写 Fetch/XHR + 性能监听
    ├── 6. socketMonitor.setupWebSocketMonitoring()  → [可选] 覆写 WebSocket
    ├── 7. report.initBeforeQueue()             → 注册 beforeunload 刷新队列
    ├── 8. page.pv()                            → 上报首次 PV
    ├── 9. page.setupListenerPage()             → 开启页面交互监控
    └── ✅ initialized = true
```

## 平台适配

SDK 支持三种运行平台：

| 平台            | 标识            | 说明                           |
| --------------- | --------------- | ------------------------------ |
| Web 浏览器      | `web`           | 标准浏览器环境                 |
| 移动端 H5       | `h5`            | iOS/Android WebView 内嵌页面   |
| 桌面端          | `X-Desktop`     | Electron 等桌面应用 WebView    |

- **H5 平台**：优先通过 DSBridge 从 Native 端获取 `sessionId` 和 `clientId`
- **Web/Desktop**：使用 `localStorage` 持久化 `clientCode`，从 cookie 中解析 `userId`
