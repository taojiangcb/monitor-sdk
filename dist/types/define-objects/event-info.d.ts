/** 用户行为事件 */
export interface EventInfo {
    /** 事件名称，如 click */
    name: string;
    /** 事件参数 */
    params?: Record<string, any>;
    /** 事件元数据 */
    metadata?: Record<string, any>;
}
