export interface SocketInfo {
    url: string;
    protocol: string;
    readyState: number;
    bufferedAmount?: number;
    extensions?: string;
    connectTime?: number;
    disconnectTime?: number;
    duration?: number;
    messageCount?: number;
    sentBytes?: number;
    receivedBytes?: number;
    errorMessage?: string;
    errorCode?: number;
    reconnectCount?: number;
    reconnectInterval?: number;
    latency?: number;
    event?: string;
    data?: any;
    [key: string]: any;
}
