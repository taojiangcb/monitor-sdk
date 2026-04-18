import { PlatformTypeEnum } from "../constants/platform-type-enum";
import { SessionInfo } from "../define-objects/session-info";
import jsbridge from "../jsbridge";
import { getPlatform } from "./device";
import { generateUniqueIdentifier } from "./identity";

const SESSION_KEY = "__xt_tracker_session_id__";
const SESSION_EXPIRE_MINUTES = 30; // 过期时间

function createSessionId() {
  // 优先从 H5 容器获取 sessionId
  if (PlatformTypeEnum.H5 === getPlatform()) {
    const sessionId = jsbridge.getSessionId();
    if (sessionId) {
      return sessionId;
    }
  }

  // 如果不是 H5 平台或未能从 H5 容器获取 sessionId，则生成新的唯一标识符
  return generateUniqueIdentifier();
}

/**
 * 创建或更新会话
 * @returns {SessionInfo} 会话信息
 */
export function createOrUpdateSession() {
  const now = Date.now();
  const sessionStr = sessionStorage.getItem(SESSION_KEY);
  let sessionData: SessionInfo = {
    sessionId: "",
    sessionStartTime: now,
    sessionDuration: 0,
    lastActive: now,
  };

  if (sessionStr) {
    try {
      sessionData = JSON.parse(sessionStr);
      const inactiveTime = (now - sessionData.lastActive) / (1000 * 60);
      // 如果会话在过期时间内，则更新会话
      if (inactiveTime < SESSION_EXPIRE_MINUTES) {
        sessionData.sessionDuration = now - sessionData.sessionStartTime || 0;
        sessionData.lastActive = now;
        localStorage.setItem(SESSION_KEY, JSON.stringify(sessionData));
        return sessionData;
      }
    } catch (e) {
      // 忽略
    }
  }

  // 创建新会话，如果会话已过期也会创建新的会话
  const newSession: SessionInfo = {
    sessionId: createSessionId(),
    sessionStartTime: now,
    sessionDuration: 0,
    lastActive: now,
  };

  sessionStorage.setItem(SESSION_KEY, JSON.stringify(newSession));
  return newSession;
}
