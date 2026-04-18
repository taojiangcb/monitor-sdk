export type MonitorInitData = {
    initialized: boolean;
    projectName: string;
    uid?: string;
    clientId?: string;
    postUrl?: string;
    enableConsoleMonitor?: boolean;
    enableSocketMonitor?: boolean;
    env?: string;
};
type InitParams = Partial<Omit<MonitorInitData, "initialized">>;
/**
 * 初始化监控
 */
declare function initMonitor(initDataParam: InitParams): void;
declare function getMonitorInitData(): MonitorInitData;
export { initMonitor, getMonitorInitData };
