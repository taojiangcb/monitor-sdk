import { ReportTypeEnum } from "../../constants/report-type-enum";
import { MonitorInfo } from "../../define-objects/monitor-info";
/**
 * 构建监控信息
 * @param type 监控类型
 * @param name 监控名称
 * @param params 监控参数
 * @param metadata 监控元数据
 * @param immediately 是否立即上报
 */
export declare function buildMint(type: ReportTypeEnum, name: string, params?: Record<string, any> | {}, metadata?: Record<string, any>, immediately?: boolean): MonitorInfo;
