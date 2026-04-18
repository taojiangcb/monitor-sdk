import { report } from "./core/report/report";
import { initMonitor } from "./core/init";
import { ReportTypeEnum } from "./constants/report-type-enum";
// import performance from './monitor/interaction/preformance';
import socket from "./monitor/socket";
import { ReportNameEnum } from "./constants/report-name-enum";
import writeList from "./monitor/write-list";

const reportWebSocketPerformance = socket.reportWebSocketPerformance;
const reportWebSocketReconnect = socket.reportWebSocketReconnect;

function reportEvent(
  name: string,
  params: Record<string, any> = {},
  metadata: Record<string, any> = {},
  immediate: boolean = false,
) {
  report(ReportTypeEnum.EVENT, name, params, metadata, immediate);
}

// 自动同步白名单配置
writeList.onSync();
// 性能需要比较早介入
// performance.webVitals();

export {
  ReportTypeEnum,
  ReportNameEnum,
  reportEvent,
  report,
  initMonitor,
  // WebSocket 相关
  reportWebSocketReconnect,
  reportWebSocketPerformance,
};
