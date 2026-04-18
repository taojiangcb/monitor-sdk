import { ApiInfo } from "./api-info";
import { DeviceInfo } from "./device-info";
import { ErrorInfo } from "./error-info";
import { EventInfo } from "./event-info";
import { GeoInfo } from "./geo-info";
import { PageInfo } from "./page-info";
import { PerformanceInfo } from "./performance-info";
import { SessionInfo } from "./session-info";
import { UserInfo } from "./user-info";

type ReplaceProp<T, K extends keyof T, V> = Omit<T, K> & { [P in K]: V };

/** 监控数据总接口 */
export interface MonitorInfo {
  projectName: string; // 项目名称
  platform: string;
  ct: number;
  timezone: string; // 时区
  version: string; // 版本号
  type: string; // 上报类型
  immediately?: boolean; // 是否立即上报
  page?: PageInfo;
  session?: SessionInfo;
  user?: UserInfo;
  geo?: GeoInfo;
  event?: EventInfo;
  device?: DeviceInfo;
  performance?: ReplaceProp<EventInfo, "params", Partial<PerformanceInfo>>;
  error?: ReplaceProp<EventInfo, "params", Partial<ErrorInfo>>;
  api?: ReplaceProp<EventInfo, "params", Partial<ApiInfo>>;
  env?: string; // 当前应用的环境
  [key: string]: any;
}
