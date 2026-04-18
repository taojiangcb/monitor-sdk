import {
  createRequestMark,
  disableApiPerformanceMonitoring,
  setupApiPerformanceMonitoring,
} from "./performance";
import { overrideFetch, overrideXHR } from "./override";

export enum API_TYPE {
  FETCH = "fetch",
  XHR = "xhr",
}

// 存储请求的额外信息，使用 requestId 作为 key
export const requestMetadata = new Map<
  string,
  {
    url: string;
    method: string;
    type: API_TYPE;
    status?: number;
    success?: boolean;
    startTime: number;
    performanceMark?: ReturnType<typeof createRequestMark>;
  }
>();

function setupListenerApi() {
  setupApiPerformanceMonitoring();
  overrideFetch();
  overrideXHR();
}

// 在 restoreAPI 中清理映射
function disableListenerApi() {
  disableApiPerformanceMonitoring();
}

export default {
  setupListenerApi,
  disableListenerApi,
};
