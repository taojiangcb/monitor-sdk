import { ApiInfo } from "./api-info";
import { DeviceInfo } from "./device-info";
import { ErrorInfo } from "./error-info";
import { EventInfo } from "./event-info";
import { GeoInfo } from "./geo-info";
import { PageInfo } from "./page-info";
import { PerformanceInfo } from "./performance-info";
import { SessionInfo } from "./session-info";
import { UserInfo } from "./user-info";
type ReplaceProp<T, K extends keyof T, V> = Omit<T, K> & {
    [P in K]: V;
};
/** 监控数据总接口 */
export interface MonitorInfo {
    projectName: string;
    platform: string;
    ct: number;
    timezone: string;
    version: string;
    type: string;
    immediately?: boolean;
    page?: PageInfo;
    session?: SessionInfo;
    user?: UserInfo;
    geo?: GeoInfo;
    event?: EventInfo;
    device?: DeviceInfo;
    performance?: ReplaceProp<EventInfo, "params", Partial<PerformanceInfo>>;
    error?: ReplaceProp<EventInfo, "params", Partial<ErrorInfo>>;
    api?: ReplaceProp<EventInfo, "params", Partial<ApiInfo>>;
    env?: string;
    [key: string]: any;
}
export {};
