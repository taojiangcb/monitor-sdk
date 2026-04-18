/** 地理信息（服务端获取） */
export interface GeoInfo {
    /** 国家 */
    country?: string;
    /** 省份/地区 */
    region?: string;
    /** 城市 */
    city?: string;
    /** 纬度 */
    latitude?: number;
    /** 经度 */
    longitude?: number;
    /** IP 地址 */
    ip?: string;
}
