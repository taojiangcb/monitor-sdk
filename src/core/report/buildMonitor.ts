import { ReportTypeEnum } from "../../constants/report-type-enum";
import { MonitorInfo } from "../../define-objects/monitor-info";
import { getMonitorInitData } from "../init";
import { createOrUpdateSession } from "../session";
import { getDeviceInfo } from "../device";
import page from "../../monitor/interaction/page";
import { getUserId, getClientCode } from "../identity";
import config from "../../config";
import { EventInfo } from "../../define-objects/event-info";
import { ApiInfo } from "../../define-objects/api-info";
import { ErrorInfo } from "../../define-objects/error-info";
import { PerformanceInfo } from "../../define-objects/performance-info";
import { SocketInfo } from "../../define-objects/socket-info";
import { getPlatform } from "../device";

/**
 * 构建监控信息
 * @param type 监控类型
 * @param name 监控名称
 * @param params 监控参数
 * @param metadata 监控元数据
 * @param immediately 是否立即上报
 */
export function buildMint(
  type: ReportTypeEnum,
  name: string,
  params?: Record<string, any> | {},
  metadata?: Record<string, any>,
  immediately: boolean = false,
): MonitorInfo {
  const initialMonitorData = getMonitorInitData();

  const preMonitorInfo: MonitorInfo = {
    projectName: initialMonitorData.projectName || "",
    ct: Date.now(),
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    version: config.version,
    platform: getPlatform(),
    immediately,
    type,
    env: initialMonitorData.env || "",
  };

  // 更新会话信息
  preMonitorInfo.session = createOrUpdateSession(); // 更新或创建 session
  preMonitorInfo.page = page.getPageInfo(); // 获取当前页面信息
  preMonitorInfo.device = getDeviceInfo(); // 获取设备信息

  if (initialMonitorData.uid) {
    initialMonitorData.uid = getUserId();
  }

  if (initialMonitorData.clientId) {
    initialMonitorData.clientId = getClientCode();
  }

  preMonitorInfo.user = {
    uid: initialMonitorData.uid || "",
    clientId: initialMonitorData.clientId || "",
  };

  const baseEvent: EventInfo = {
    name,
    params,
    metadata,
  };

  if (type === ReportTypeEnum.EVENT) {
    preMonitorInfo.event = baseEvent;
  }

  if (type === ReportTypeEnum.PERFORMANCE) {
    preMonitorInfo.performance = {
      ...baseEvent,
      params: params as Partial<PerformanceInfo>,
    };
  }

  if (type === ReportTypeEnum.ERROR) {
    preMonitorInfo.error = {
      ...baseEvent,
      params: params as Partial<ErrorInfo>,
    };
  }

  if (type === ReportTypeEnum.API) {
    preMonitorInfo.api = {
      ...baseEvent,
      params: params as Partial<ApiInfo>,
    };
  }

  if (type === ReportTypeEnum.SOCKET) {
    preMonitorInfo.socket = {
      ...baseEvent,
      params: params as Partial<SocketInfo>,
    };
  }

  return preMonitorInfo;
}
