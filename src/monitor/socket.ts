import { ReportTypeEnum } from "../constants/report-type-enum";
import { ReportNameEnum } from "../constants/report-name-enum";
import { report } from "../core/report/report";
import { SocketInfo } from "../define-objects/socket-info";
import { getOriginalConsole } from "./interaction/console";
import { generateUniqueIdentifier } from "../core/identity";

// WebSocket 连接映射，用于跟踪每个连接的状态
const socketConnections = new Map<WebSocket, SocketConnectionData>();

interface SocketConnectionData {
  url: string; // WebSocket 连接的 URL
  protocol: string; // 使用的协议
  connectTime: number; // 连接建立的时间戳
  messageCount: number; // 消息数量（收发总数）
  sentBytes: number; // 已发送的字节数
  receivedBytes: number; // 已接收的字节数
  reconnectCount: number; // 重连次数
  lastPingTime?: number; // 最近一次 ping 的时间戳（可选）
  latencyHistory: number[]; // 延迟历史记录（用于计算平均延迟）
}

/**
 * 计算消息大小（字节）
 */
function getMessageSize(data: any): number {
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
function calculateLatency(connectionData: SocketConnectionData): number {
  const { latencyHistory } = connectionData;
  if (latencyHistory.length === 0) return 0;

  const sum = latencyHistory.reduce((a, b) => a + b, 0);
  return Math.round(sum / latencyHistory.length);
}

/**
 * 覆盖原生 WebSocket
 */
export function overrideWebSocket() {
  if (!window.WebSocket) return;

  const OriginalWebSocket = window.WebSocket;
  const OControl = getOriginalConsole();

  function MonitorWebSocket(url: string | URL, protocols?: string | string[]) {
    const socketUrl = url.toString();
    const socketProtocol = Array.isArray(protocols)
      ? protocols.join(",")
      : protocols || "";

    const socketId = generateUniqueIdentifier();
    const connectStartTime = Date.now();

    // 初始化连接数据
    const connectionData: SocketConnectionData = {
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
    const connectingInfo: SocketInfo = {
      ...connectionData,
      readyState: ws.readyState,
    };

    report(ReportTypeEnum.SOCKET, ReportNameEnum.WS_CONNECTING, connectingInfo);

    // 立即设置连接数据映射
    socketConnections.set(ws, connectionData);

    // 监听连接打开
    ws.addEventListener("open", function (event) {
      const connectTime = Date.now() - connectStartTime;
      const socketInfo: SocketInfo = {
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

      report(ReportTypeEnum.SOCKET, ReportNameEnum.WS_CONNECT, socketInfo);
    });

    // 监听连接关闭
    ws.addEventListener("close", function (event) {
      const data = socketConnections.get(ws);
      if (data) {
        const totalDuration = Date.now() - data.connectTime;
        const socketInfo: SocketInfo = {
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

        report(ReportTypeEnum.SOCKET, ReportNameEnum.WS_DISCONNECT, socketInfo);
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
      } else if (ws.readyState === WebSocket.OPEN) {
        errorType = "runtime_error";
        errorMessage = "WebSocket runtime error";
      } else if (
        ws.readyState === WebSocket.CLOSING ||
        ws.readyState === WebSocket.CLOSED
      ) {
        errorType = "disconnection_error";
        errorMessage = "WebSocket disconnection error";
      }

      // 检查网络错误
      if (navigator.onLine === false) {
        errorType = "network_offline";
        errorMessage = "Network is offline";
      }

      const socketInfo: SocketInfo = {
        url: socketUrl,
        protocol: socketProtocol,
        readyState: ws.readyState,
        errorMessage,
        errorType,
        messageCount: data?.messageCount || 0,
        sentBytes: data?.sentBytes || 0,
        receivedBytes: data?.receivedBytes || 0,
        reconnectCount: data?.reconnectCount || 0,
        socketId,
      };

      report(ReportTypeEnum.SOCKET, ReportNameEnum.WS_ERROR, socketInfo);
    });

    // 重写 send 方法，添加发送错误处理
    const originalSend = ws.send.bind(ws);
    ws.send = function (
      data: string | ArrayBufferLike | Blob | ArrayBufferView,
    ) {
      try {
        const connectionData = socketConnections.get(ws);

        // 检查连接状态
        if (ws.readyState !== WebSocket.OPEN) {
          throw new Error(
            `Cannot send message: WebSocket is ${getReadyStateText(
              ws.readyState,
            )}`,
          );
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
      } catch (error: any) {
        // 发送失败错误处理
        const connectionData = socketConnections.get(ws);
        const socketInfo: SocketInfo = {
          url: socketUrl,
          protocol: socketProtocol,
          readyState: ws.readyState,
          errorMessage: `Send message failed: ${error?.message}`,
          errorType: "send_failed",
          messageCount: connectionData?.messageCount || 0,
          sentBytes: connectionData?.sentBytes || 0,
          socketId,
          error: error.message,
          message: data,
        };

        report(ReportTypeEnum.SOCKET, ReportNameEnum.WS_ERROR, socketInfo);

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
  } catch (e) {
    // 如果无法定义，跳过
  }

  // 安全复制其他静态属性
  Object.getOwnPropertyNames(OriginalWebSocket).forEach((prop) => {
    if (prop === "prototype" || prop === "name" || prop === "length") return;
    if (
      prop === "CONNECTING" ||
      prop === "OPEN" ||
      prop === "CLOSING" ||
      prop === "CLOSED"
    )
      return;

    const desc = Object.getOwnPropertyDescriptor(OriginalWebSocket, prop);
    if (!desc) return;

    try {
      Object.defineProperty(MonitorWebSocket, prop, desc);
    } catch (e) {
      // 忽略无法定义的属性
    }
  });

  window.WebSocket = MonitorWebSocket as any;
  OControl.log("WebSocket monitoring enabled");
}

/**
 * 获取 WebSocket 关闭码对应的文本描述
 */
function getCloseReasonText(code: number): string {
  const closeCodeMap: Record<number, string> = {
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
function getReadyStateText(readyState: number): string {
  const stateMap: Record<number, string> = {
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
export function reportWebSocketReconnect(
  url: string,
  reconnectCount: number,
  reconnectInterval: number,
) {
  const socketInfo: SocketInfo = {
    url,
    protocol: "",
    readyState: WebSocket.CONNECTING,
    reconnectCount,
    reconnectInterval,
  };

  report(ReportTypeEnum.SOCKET, ReportNameEnum.WS_RECONNECT, socketInfo);
}

/**
 * 上报 WebSocket 性能数据
 */
export function reportWebSocketPerformance() {
  for (const [ws, data] of socketConnections) {
    if (ws.readyState === WebSocket.OPEN) {
      const currentTime = Date.now();
      const totalDuration = currentTime - data.connectTime;

      const socketInfo: SocketInfo = {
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

      report(ReportTypeEnum.SOCKET, ReportNameEnum.WS_PERFORMANCE, socketInfo);
    }
  }
}

/**
 * 清理 WebSocket 监控
 */
export function disableWebSocketMonitoring() {
  socketConnections.clear();
}

/**
 * 启动 WebSocket 监控
 */
function setupWebSocketMonitoring() {
  overrideWebSocket();

  // 定期上报性能数据（可选）
  setInterval(() => {
    reportWebSocketPerformance();
  }, 30000); // 每30秒上报一次性能数据
}

export default {
  setupWebSocketMonitoring,
  disableWebSocketMonitoring,
  overrideWebSocket,
  reportWebSocketReconnect,
  reportWebSocketPerformance,
};
