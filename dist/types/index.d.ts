import { report } from "./core/report/report";
import { initMonitor } from "./core/init";
import { ReportTypeEnum } from "./constants/report-type-enum";
import { ReportNameEnum } from "./constants/report-name-enum";
declare const reportWebSocketPerformance: typeof import("./monitor/socket").reportWebSocketPerformance;
declare const reportWebSocketReconnect: typeof import("./monitor/socket").reportWebSocketReconnect;
declare function reportEvent(name: string, params?: Record<string, any>, metadata?: Record<string, any>, immediate?: boolean): void;
export { ReportTypeEnum, ReportNameEnum, reportEvent, report, initMonitor, reportWebSocketReconnect, reportWebSocketPerformance, };
