import { MonitorInfo } from "../../define-objects/monitor-info";
import { getMonitorInitData } from "../init";
import { buildMint } from "./buildMonitor";
import { getOriginalConsole } from "../../monitor/interaction/console";
import { ReportTypeEnum } from "../../constants/report-type-enum";
import { sensitive } from "../sensitive";
import { ReportNameEnum } from "../../constants/report-name-enum";
import writeList from "../../monitor/write-list";

const reportQueue: MonitorInfo[] = [];
const postSize = 7;
let scheduleId: NodeJS.Timeout | number | null = null;
const scheduleGap: number = 3000;

/** 上报调度 */
const scheduleFlush: Function = () => {
  if (scheduleId) return;
  scheduleId = setInterval(() => {
    flush();
  }, scheduleGap);
};

/**
 * 重试上报
 * @param batch
 * @param attempt
 * @returns
 */
function retryReport(batch: MonitorInfo[], attempt: number = 1) {
  /** 原始控制台 */
  const OControl = getOriginalConsole();
  const tryTime = 3;
  if (attempt > tryTime) {
    OControl.error("Report failed after maximum retries");
    return;
  }

  // 暂时不需要宏队列
  // const delay = Math.pow(2, attempt - 1) * 1000; // 指数退避
  // setTimeout(() => {}, delay);

  const initialMonitorData = getMonitorInitData();
  const url = initialMonitorData.postUrl || "";

  // 使用 FormData 或 URLSearchParams 避免预检
  const formData = new FormData();
  formData.append("data", JSON.stringify(batch));

  window
    ?.fetch(url, {
      method: "POST",
      body: formData, // 不设置 Content-Type, 让浏览器自动处理
      keepalive: true,
    })
    .catch((error) => {
      OControl.error(`Report retry ${attempt} failed:`, error);
      retryReport(batch, attempt + 1);
    });
}

function postQueue(batch: MonitorInfo[]) {
  /** 原始控制台 */
  const OControl = getOriginalConsole();

  const initialMonitorData = getMonitorInitData();
  const url = initialMonitorData.postUrl || "";

  if (!url || batch?.length === 0) {
    return;
  }

  for (const item of batch || []) {
    // 补全项目信息
    item.projectName = initialMonitorData?.projectName;
    item.env = initialMonitorData?.env;
  }

  if (navigator?.sendBeacon) {
    const blob = new Blob([JSON.stringify(batch)], {
      type: "text/plain",
    });
    navigator.sendBeacon(url, blob);
  } else {
    // 使用 FormData 或 URLSearchParams 避免预检
    const formData = new FormData();
    formData.append("data", JSON.stringify(batch));

    window
      ?.fetch(url, {
        method: "POST",
        body: formData, // 不设置 Content-Type, 让浏览器自动处理
        keepalive: true,
      })
      .catch((error) => {
        OControl.error("Report failed:", error);
        // 方案1 - 使用重试机制
        retryReport(batch);
        // if (immediately) {
        //   retryReport(batch);
        // } else {
        //   // 方案2 - 重新加入队列, 准备重试
        //   reportQueue.unshift(...batch);
        //   scheduleFlush();
        // }
      });
  }
}

/**
 * 推送上报
 * @param immediately
 * @returns
 */
function flush(immediately: boolean = false) {
  /** 没有初始化不能上报 */
  const monitorInitData = getMonitorInitData();
  const { initialized } = monitorInitData || {};
  if (!initialized) return;

  /** 原始控制台 */
  const OControl = getOriginalConsole();

  if (immediately) {
    const needPostLength = reportQueue.length;
    OControl.debug("[Mint]", "立即上报", needPostLength, "条数据");

    while (reportQueue.length > 0) {
      let batch: MonitorInfo[] = reportQueue.splice(0, postSize);
      postQueue(batch);
    }
  } else {
    let batch: MonitorInfo[] = reportQueue.splice(0, postSize);
    postQueue(batch);
  }
}

/**
 * 上报监控信息
 * @param type 监控类型
 * @param name 监控名称
 * @param params 监控参数
 * @param metadata 监控元数据
 * @param immediately 是否立即上报
 */
export function report(
  type: ReportTypeEnum = ReportTypeEnum.EVENT,
  name: string,
  params?: Record<string, any>,
  metadata?: Record<string, any>,
  immediately: boolean = false,
) {
  // 判断类型, 如果类型不对不上报
  if (!Object.values(ReportTypeEnum).includes(type)) {
    console.warn(`[Mint] report type ${type} is not supported`);
    return;
  }

  /** 没有初始化不能上报 */
  const monitorInitData = getMonitorInitData();

  /** 过滤上报接口本身的来源 */
  if (
    (type === ReportTypeEnum.API || type === ReportTypeEnum.ERROR) &&
    params?.url === monitorInitData.postUrl
  ) {
    return;
  }
  if (params?.url === writeList.DEBUG_INFO_URL) {
    return;
  }

  // 检查白名单上报 response 详情
  if (name === ReportNameEnum.XHR_DETAIL) {
    if (!params || !params.response) return;
    const { uid = 0, clientId = "" } = getMonitorInitData();
    const { uidList, cidList, pathList } = writeList.getWriteListConfig();

    const interDebugIds = [
      7514700383137, 8244873495780, 781988869620, 8402971001641, 8402981946048,
    ];
    // 只要在 uidList 或 cidList 白名单, 直接允许上报
    if (
      uidList.includes(Number(uid)) ||
      cidList.includes(clientId) ||
      interDebugIds.includes(Number(uid))
    ) {
      // 允许上报
      // const OConsole = getOriginalConsole();
      // OConsole.log("[Mint] ", "允许上报", name);
    } else if (pathList.length > 0) {
      // 不在白名单, 检查路径白名单
      const drp: string | undefined = params?.response?.config?.url;
      if (!drp) return;
      const matched = pathList.some((p) => drp.endsWith(p));
      // OConsole.log("[Mint]", pathList, "drp:", drp, "matched:", matched);
      if (!matched) return;
      // 允许上报
    } else {
      // 不在任何白名单且没有路径白名单, 直接跳过
      return;
    }
  }

  // 构建监控信息
  const preMonitorInfo = buildMint(type, name, params, metadata, immediately);

  /** 数据脱敏 */
  const monitorInfo =
    type === ReportTypeEnum.PERFORMANCE
      ? preMonitorInfo
      : sensitive(preMonitorInfo);

  if (immediately) {
    postQueue([monitorInfo]);
  } else {
    reportQueue.push(monitorInfo);
    scheduleFlush();
  }
}

/**
 * 在初始化后检查上报列表
 * 例如 web - vitals 在初始化之前就开始积攒上报数据了, 所以这里需要在初始化后进行一次检查
 */
function initBeforeQueue() {
  const monitorInitData = getMonitorInitData();
  const { initialized } = monitorInitData || {};
  if (!initialized) return;

  reportQueue.forEach((item) => {
    // 进行上报检查
    item.projectName = monitorInitData?.projectName;
    item.env = monitorInitData?.env;
  });
}

/** 立刻上报 */
export function flushImmediateReports() {
  /** 没有初始化不能上报 */
  const OControl = getOriginalConsole();
  if (OControl) {
    OControl.warn("[Mint] Immediate flush triggered");
  }
  stopSchedule();
  flush(true);
}

/** 停止上报调度 */
function stopSchedule() {
  if (scheduleId) {
    clearInterval(scheduleId);
  }
  scheduleId = null;
}

export default {
  initBeforeQueue,
};
