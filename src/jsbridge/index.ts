import dsBridge from "dsbridge";
import { getOriginalConsole } from "../monitor/interaction/console";

enum NativeAPI {
  SESSION_ID = "sessionId", // 获取 Native 端的 Session ID
  CLIENT_ID = "clientId", // 获取 Native 端的 Client ID
}

function call(api: string, params?: any, callback?: (result: any) => void) {
  const OControl = getOriginalConsole();
  if (typeof window === "undefined") return;
  try {
    if (dsBridge.hasNativeMethod(api)) {
      return dsBridge.call(api, params, callback);
    } else {
      OControl?.warn(`[logErr] 没有找到对应的Native方法: ${api}`);
    }
  } catch (e) {
    OControl?.error(`[logErr] call ${api} fail`, e);
  }
}

function getSessionId(): string {
  return call(NativeAPI.SESSION_ID) || "";
}

function getClientId(): string {
  return call(NativeAPI.CLIENT_ID) || "";
}

export default {
  getSessionId,
  getClientId,
  call,
};
