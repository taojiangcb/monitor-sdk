# 上报机制

## 上报流程总览

```
监控模块采集数据
       │
       ▼
  report(type, name, params, metadata, immediately)
       │
       ├── 类型校验（ReportTypeEnum 白名单）
       ├── 过滤自身上报接口（避免循环）
       ├── 过滤白名单配置请求
       ├── 白名单检查（xhr_detail 类型）
       │
       ▼
  buildMint()  →  构建标准化 MonitorInfo
       │
       ├── 附加 session / page / device / user 信息
       ├── sensitive() 脱敏处理
       │
       ▼
  推入 reportQueue 队列
       │
       ├── immediately = true  → 立即全量发送
       └── immediately = false → 等待定时调度
```

## 批量队列机制

| 参数         | 值       | 说明               |
| ------------ | -------- | ------------------ |
| `postSize`   | 7        | 每批最大发送条数   |
| `scheduleGap`| 3000 ms  | 定时调度间隔       |

- SDK 维护一个 `reportQueue` 数组
- `scheduleFlush()` 启动一个 `setInterval`（3 秒），每次从队列头部取出最多 7 条数据发送
- 当 `immediately = true` 时，循环取出直到队列清空
- 未初始化时，调用 `flush()` 会直接返回，不做任何操作

## 发送方式

### 优先：`navigator.sendBeacon`

```typescript
const blob = new Blob([JSON.stringify(batch)], { type: 'text/plain' });
navigator.sendBeacon(url, blob);
```

- 不受页面卸载影响，适合离开页面前的最后一次上报
- 使用 `text/plain` 类型避免 CORS 预检请求

### 降级：`fetch` POST

```typescript
const formData = new FormData();
formData.append('data', JSON.stringify(batch));

fetch(url, {
  method: 'POST',
  body: formData,        // 不手动设置 Content-Type
  keepalive: true,       // 允许页面关闭后继续发送
});
```

- 使用 `FormData` 避免跨域预检
- 设置 `keepalive: true` 确保页面关闭后请求能完成

## 重试策略

当 fetch 发送失败时，触发 `retryReport()`：

| 机制       | 值             |
| ---------- | -------------- |
| 最大重试次数 | 3 次          |
| 重试方式   | 立即重试（无延迟） |

> 源码中预留了指数退避逻辑（`2^(attempt-1) * 1000ms`），当前未启用。

## 敏感信息脱敏 (`core/sensitive.ts`)

上报前自动移除敏感字段：

### 脱敏规则

以下字段名（不区分大小写）会被替换为 `"***"`：

- `authorization`
- `password`
- `token`
- `access_token` / `access-token`
- `auth` / `authToken`

### 特殊处理

- **`data` 字段**：如果值是对象，递归脱敏后 `JSON.stringify`
- **循环引用**：使用 `WeakMap` 检测和缓存已处理对象
- **特殊类型**：`Date` → `toISOString()` / `Error` → `{name, message, stack}` / `Map` → 普通对象 / `Set` → 数组

## 自身上报过滤

SDK 会自动过滤以下请求，避免监控上报接口本身产生无限循环：

1. API 或 Error 类型中，URL 等于 `postUrl`（上报地址）的请求
2. URL 等于白名单配置地址 `debugInfo.json` 的请求

## 页面卸载处理

页面关闭/刷新时（`beforeunload`），SDK 会：

1. 调用 `flushImmediateReports()` — 立即发送队列中所有数据
2. 关闭 API 性能监听（`disableApiPerformanceMonitoring`）
3. 关闭错误监听（`disabledErrorListener`）
4. 移除所有事件监听器

## 会话管理

| 配置     | 值                     |
| -------- | ---------------------- |
| 存储位置 | `sessionStorage`       |
| 存储 Key | `__xt_tracker_session_id__` |
| 过期时间 | 30 分钟无活动          |

- 每次上报时调用 `createOrUpdateSession()` 更新 `lastActive`
- 不活跃超过 30 分钟后自动创建新会话
- H5 平台优先从 Native 端获取 `sessionId`（通过 DSBridge）

## 构建与发布

```bash
# 开发模式（watch + sourcemap）
npm run dev

# 生产构建（含 Terser 压缩）
npm run build
```

输出产物：

| 文件               | 格式 | 用途                    |
| ------------------ | ---- | ----------------------- |
| `dist/index.cjs.js` | CJS  | Node.js / CommonJS 项目 |
| `dist/index.esm.js` | ESM  | 现代打包工具 (Vite 等)  |
| `dist/index.umd.js` | UMD  | `<script>` 标签引入     |
| `dist/index.d.ts`    | —    | TypeScript 类型声明     |
