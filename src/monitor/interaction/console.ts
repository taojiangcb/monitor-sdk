import { report } from "../../core/report/report";
import { ReportTypeEnum } from "../../constants/report-type-enum";
import { ReportNameEnum } from "../../constants/report-name-enum";

// 定义原始 console 方法的接口
interface OriginalConsole {
  log: (...args: any[]) => void;
  warn: (...args: any[]) => void;
  error: (...args: any[]) => void;
  info: (...args: any[]) => void;
  debug: (...args: any[]) => void;
}

// 保存原始的 console 方法
let originalConsole: OriginalConsole;

interface ConsoleLogData {
  level: "log" | "warn" | "error" | "info" | "debug";
  args: any[];
  timestamp: number;
  stack?: string;
}

/**
 * 覆盖 console 方法来监控日志输出
 */
export function overrideConsole() {
  originalConsole = {
    log: console.log,
    warn: console.warn,
    error: console.error,
    info: console.info,
    debug: console.debug,
  };

  // 覆盖 console.log
  console.log = function (...args: any[]) {
    const logData: ConsoleLogData = {
      level: "log",
      args: args,
      timestamp: Date.now(),
    };

    // 上报日志数据
    report(ReportTypeEnum.EVENT, ReportNameEnum.CONSOLE_LOG, logData);
    // 调用原始方法
    originalConsole.log.apply(console, args);
  };

  // 覆盖 console.warn
  console.warn = function (...args: any[]) {
    const logData: ConsoleLogData = {
      level: "warn",
      args: args,
      timestamp: Date.now(),
    };

    report(ReportTypeEnum.EVENT, ReportNameEnum.CONSOLE_WARN, logData);
    originalConsole.warn.apply(console, args);
  };

  // 覆盖 console.error
  console.error = function (...args: any[]) {
    const logData: ConsoleLogData = {
      level: "error",
      args: args,
      timestamp: Date.now(),
      stack: new Error().stack,
    };

    report(ReportTypeEnum.EVENT, ReportNameEnum.CONSOLE_ERROR, logData);
    originalConsole.error.apply(console, args);
  };

  // 覆盖 console.info
  console.info = function (...args: any[]) {
    const logData: ConsoleLogData = {
      level: "info",
      args: args,
      timestamp: Date.now(),
    };

    report(ReportTypeEnum.EVENT, ReportNameEnum.CONSOLE_INFO, logData);
    originalConsole.info.apply(console, args);
  };

  // 覆盖 console.debug
  console.debug = function (...args: any[]) {
    const logData: ConsoleLogData = {
      level: "debug",
      args: args,
      timestamp: Date.now(),
    };

    report(ReportTypeEnum.EVENT, ReportNameEnum.CONSOLE_DEBUG, logData);
    originalConsole.debug.apply(console, args);
  };
}

/**
 * 恢复原始的 console 方法
 */
export function restoreConsole() {
  console.log = originalConsole.log;
  console.warn = originalConsole.warn;
  console.error = originalConsole.error;
  console.info = originalConsole.info;
  console.debug = originalConsole.debug;
}

/**
 * 获取原始的 console 方法
 */
export function getOriginalConsole() {
  if (!originalConsole) {
    // throw new Error('Console methods have not been overridden yet.');
    return {
      log: console.log,
      warn: console.warn,
      error: console.error,
      info: console.info,
      debug: console.debug,
    };
  }
  return originalConsole;
}
