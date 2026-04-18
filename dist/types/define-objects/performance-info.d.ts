import { EventInfo } from "./event-info";
/** 页面性能信息 */
export interface PerformanceInfo extends EventInfo {
    params: {
        /** 首次绘制（ms） */
        fp?: number;
        /** 首次内容绘制 */
        fcp?: number;
        /** 最大内容绘制 */
        lcp?: number;
        /** 首次输入延迟 */
        fid?: number;
        /** 累计布局偏移 */
        cls?: number;
        /** 可交互时间 */
        tti?: number;
        /** 阻塞总时长 */
        tbt?: number;
        /** DNS 查询耗时 */
        dns?: number;
        /** TCP 连接耗时 */
        tcp?: number;
        /** SSL 握手耗时 */
        ssl?: number;
        /** 首字节时间 */
        ttfb?: number;
        [key: string]: any;
    };
}
