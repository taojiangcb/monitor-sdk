import { PlatformTypeEnum } from "../constants/platform-type-enum";
import jsbridge from "../jsbridge";
import { getPlatform } from "./device";

type GetUserID = Function & {
  userId?: number;
  cookie?: string;
};

const _CLIENT_CODE_KEY = "__xt_client_code__";

const generateUniqueIdentifier = function () {
  // 增强版：时间戳 + 更长随机字符串 + 计数器
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 15); // 13位随机字符
  const counter = ((Math.random() * 1000) | 0).toString(36); // 3位计数器
  return `${timestamp}-${random}-${counter}`;
};

const createClientCode = function () {
  let code = "";
  if (window.localStorage) {
    code = window.localStorage.getItem(_CLIENT_CODE_KEY) || "";
    if (!code) {
      code = generateUniqueIdentifier();
      window.localStorage.setItem(_CLIENT_CODE_KEY, code);
    }
  }
  return code;
};

const getUserId: GetUserID = () => {
  getUserId.userId = getUserId.userId || 0;
  // 检查是否在浏览器环境中
  if (typeof window === "undefined" || typeof document === "undefined") {
    return getUserId.userId;
  }
  try {
    var cookie = document?.cookie || "";
    if (getUserId.cookie === cookie) return getUserId.userId;
    getUserId.cookie = cookie;
    var tokenPart = cookie.split("token=")[1];
    if (!tokenPart) return getUserId.userId;
    getUserId.userId = JSON.parse(atob(tokenPart.split(".")[1])).userId || 0;
    return getUserId.userId;
  } catch (e) {
    return getUserId.userId;
  }
};

function getClientCode() {
  let clientCode = "";
  // 检查是否在浏览器环境中
  if (typeof window === "undefined" || typeof document === "undefined") {
    return "";
  }

  // native 优先通过 jsbridge 获取 clientId
  if (getPlatform() === PlatformTypeEnum.H5) {
    const clientId = jsbridge.getClientId();
    if (clientId) {
      return clientId;
    }
  }

  // 如果不是 H5 平台或未能从 H5 容器获取 clientId，则生成新的唯一标识符
  try {
    clientCode = document.cookie.split("clientCode=")[1].split(";")[0];
    if (!clientCode) {
      clientCode = createClientCode();
    }
  } catch (e) {
    clientCode = createClientCode();
  }

  return clientCode;
}

export { getUserId, getClientCode, generateUniqueIdentifier };
