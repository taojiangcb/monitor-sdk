/** API 性能采集 */
export interface ApiInfo {
    /** API 地址 */
    url: string;
    /** 请求类型，如 fetch */
    type: string;
    /** 请求耗时 */
    duration: number;
    /** 请求开始时间 */
    startTime: number;
    /** 请求名称 */
    name: string;
    /** 请求唯一标识 */
    requestId?: string;
    /** HTTP 状态码 */
    status?: number;
    /** HTTP 状态文本 */
    statusText?: string;
    /** 请求是否成功 */
    success?: boolean;
    /** DNS 查询耗时 */
    dns?: number;
    /** TCP 连接耗时 */
    tcp?: number;
    /** SSL 握手耗时 */
    ssl?: number;
    /** 首字节时间 */
    ttfb?: number;
    /** 响应时间 */
    responseTime?: number;
    /** 传输大小 */
    transferSize?: number;
    /** 编码后大小 */
    encodedBodySize?: number;
    /** 解码后大小 */
    decodedBodySize?: number;
}
