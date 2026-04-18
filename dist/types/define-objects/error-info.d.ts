import { EventInfo } from "./event-info";
/**
 * 错误信息
 */
export interface ErrorInfo extends EventInfo {
    /**
     * 错误名称
     */
    name: string;
    /**
     * 错误类型
     */
    type: string;
    /**
     * 错误信息
     */
    message?: string;
    /**
     * 错误堆栈
     */
    stack?: string;
}
