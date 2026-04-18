import { ReportTypeEnum } from "../../constants/report-type-enum";
/**
 * 上报监控信息
 * @param type 监控类型
 * @param name 监控名称
 * @param params 监控参数
 * @param metadata 监控元数据
 * @param immediately 是否立即上报
 */
export declare function report(type: ReportTypeEnum | undefined, name: string, params?: Record<string, any>, metadata?: Record<string, any>, immediately?: boolean): void;
/**
 * 在初始化后检查上报列表
 * 例如 web - vitals 在初始化之前就开始积攒上报数据了, 所以这里需要在初始化后进行一次检查
 */
declare function initBeforeQueue(): void;
/** 立刻上报 */
export declare function flushImmediateReports(): void;
declare const _default: {
    initBeforeQueue: typeof initBeforeQueue;
};
export default _default;
