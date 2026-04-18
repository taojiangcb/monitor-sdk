import config from "../config";
import errorMonitor from "../monitor/error";
import apiMonitor from "../monitor/api";
import {
  getOriginalConsole,
  overrideConsole,
} from "../monitor/interaction/console";
import { getClientCode, getUserId } from "./identity";
import { createOrUpdateSession } from "./session";
import page from "../monitor/interaction/page";
import socketMonitor from "../monitor/socket";
import report from "./report/report";

export type MonitorInitData = {
  initialized: boolean;
  projectName: string;
  uid?: string;
  clientId?: string;
  postUrl?: string;
  enableConsoleMonitor?: boolean; // 是否启用控制台监控
  enableSocketMonitor?: boolean; // 是否启用WebSocket监控
  env?: string; // 当前应用的环境
};

const initData: MonitorInitData = {
  initialized: false,
  projectName: "default",
  postUrl: config.postUrl, // 上报地址
  enableConsoleMonitor: false,
  enableSocketMonitor: false,
  env: "",
};

type InitParams = Partial<Omit<MonitorInitData, "initialized">>;

/**
 * 初始化监控
 */
function initMonitor(initDataParam: InitParams) {
  function doInit() {
    // 防止重复初始化
    if (initData.initialized) return;

    initData.projectName = initDataParam.projectName || "default"; // 项目名称
    initData.postUrl = initDataParam.postUrl || config.postUrl; // 上报地址
    initData.uid = initDataParam.uid || getUserId(); // 用户ID
    initData.clientId = initDataParam.clientId || getClientCode(); // 客户端ID
    initData.enableConsoleMonitor = initDataParam.enableConsoleMonitor || false;
    initData.enableSocketMonitor = initDataParam.enableSocketMonitor || false;
    initData.env = initDataParam.env || "";

    // 启用 console 监控
    if (initData.enableConsoleMonitor) {
      overrideConsole();
    }
    const OConsole = getOriginalConsole();

    // 初始化 session
    createOrUpdateSession();

    errorMonitor.setupErrorListeners(); // 错误监控开启
    apiMonitor.setupListenerApi(); // api监控
    if (initData.enableSocketMonitor) {
      socketMonitor.setupWebSocketMonitoring(); // WebSocket监控
    }

    report.initBeforeQueue();

    page.pv(); // 第一次进来上报 pv
    page.setupListenerPage(); // 页面交互监控

    OConsole.info("Monitor SDK version is:", config.version);
    OConsole.info(
      "Initializing monitor with project:",
      initDataParam.projectName,
    );

    initData.initialized = true;
  }

  if (document.readyState === "loading") {
    // DOM 还在加载中，等待 DOMContentLoaded
    document.addEventListener("DOMContentLoaded", doInit, { once: true });
  } else {
    // DOM 已经加载完成（interactive 或 complete），立即初始化
    doInit();
  }
}

function getMonitorInitData() {
  return initData;
}

export { initMonitor, getMonitorInitData };
