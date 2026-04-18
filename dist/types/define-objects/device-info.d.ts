/** 设备环境信息 */
export interface DeviceInfo {
    /** UserAgent 字符串 */
    userAgent?: string;
    /** 操作系统 */
    os?: string;
    /** 操作系统版本 */
    osVersion?: string;
    /** 浏览器名称 */
    browser?: string;
    /** 浏览器版本 */
    browserVersion?: string;
    /** 屏幕分辨率 */
    screenResolution?: string;
    /** 语言 */
    language?: string;
    /** 网络类型 */
    networkType?: string;
    /** IP 地址 */
    ip?: string;
    /** 设备 ID */
    imei?: string;
}
