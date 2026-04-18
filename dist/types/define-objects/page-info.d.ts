/** 页面信息 */
export interface PageInfo {
    /** 当前页面 URL */
    url: string;
    /** 上一个页面的 URL */
    referrer?: string;
    /** 页面标题 */
    title?: string;
}
