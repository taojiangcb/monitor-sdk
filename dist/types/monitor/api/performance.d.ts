/**
 * 增强版请求标记 - WebView 兼容
 */
export declare function createRequestMark(requestId: string, url: string): {
    markEnd: () => void;
    cleanup: () => void;
};
export declare function setupApiPerformanceMonitoring(): void;
export declare function disableApiPerformanceMonitoring(): void;
