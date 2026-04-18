// src/define-objects/socket-info.ts
export interface SocketInfo {
  url: string;
  protocol: string;
  readyState: number;
  bufferedAmount?: number;
  extensions?: string;

  // 连接相关
  connectTime?: number;
  disconnectTime?: number;
  duration?: number;

  // 消息相关
  messageCount?: number;
  sentBytes?: number;
  receivedBytes?: number;

  // 错误相关
  errorMessage?: string;
  errorCode?: number;

  // 重连相关
  reconnectCount?: number;
  reconnectInterval?: number;

  // 性能相关
  latency?: number;

  // 自定义数据
  event?: string;
  data?: any;

  [key: string]: any;
}
