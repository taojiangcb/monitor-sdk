/**
 * 覆盖原生 WebSocket
 */
export declare function overrideWebSocket(): void;
/**
 * 手动上报 WebSocket 重连事件
 */
export declare function reportWebSocketReconnect(url: string, reconnectCount: number, reconnectInterval: number): void;
/**
 * 上报 WebSocket 性能数据
 */
export declare function reportWebSocketPerformance(): void;
/**
 * 清理 WebSocket 监控
 */
export declare function disableWebSocketMonitoring(): void;
/**
 * 启动 WebSocket 监控
 */
declare function setupWebSocketMonitoring(): void;
declare const _default: {
    setupWebSocketMonitoring: typeof setupWebSocketMonitoring;
    disableWebSocketMonitoring: typeof disableWebSocketMonitoring;
    overrideWebSocket: typeof overrideWebSocket;
    reportWebSocketReconnect: typeof reportWebSocketReconnect;
    reportWebSocketPerformance: typeof reportWebSocketPerformance;
};
export default _default;
