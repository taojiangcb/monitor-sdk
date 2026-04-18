import { DeviceInfo } from "../define-objects/device-info";
import { OSTypeEnum } from "../constants/os-type-enum";
import { PlatformTypeEnum } from "../constants/platform-type-enum";

export function getDeviceInfo(): DeviceInfo {
  const ua = navigator.userAgent;
  if (!ua) return {} as DeviceInfo;
  return {
    userAgent: ua,
    language: navigator?.language,
    os: getOS(),
  };
}

export function getOS(): OSTypeEnum {
  const ua = window.navigator.userAgent.toLowerCase();
  if (ua.includes("iphone") || ua.includes("ipad") || ua.includes("ipod")) {
    return OSTypeEnum.IOS;
  }
  if (ua.includes("android")) {
    return OSTypeEnum.ANDROID;
  }
  if (ua.includes("macintosh")) {
    return OSTypeEnum.MAC;
  }
  if (ua.includes("windows")) {
    return OSTypeEnum.WINDOWS;
  }
  return OSTypeEnum.UNKNOWN;
}

export function isDesktop(): boolean {
  const ua = window?.navigator?.userAgent?.toLowerCase() || "";
  if (ua.includes("xt-desktop")) {
    return true;
  }
  return false;
}

export function getPlatform() {
  const os = getOS();
  if (os === OSTypeEnum.IOS || os === OSTypeEnum.ANDROID) {
    return PlatformTypeEnum.H5;
  }
  if (isDesktop()) {
    return PlatformTypeEnum.XT_DESKTOP;
  }
  return PlatformTypeEnum.WEB;
}
