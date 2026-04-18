import { DeviceInfo } from "../define-objects/device-info";
import { OSTypeEnum } from "../constants/os-type-enum";
import { PlatformTypeEnum } from "../constants/platform-type-enum";
export declare function getDeviceInfo(): DeviceInfo;
export declare function getOS(): OSTypeEnum;
export declare function isDesktop(): boolean;
export declare function getPlatform(): PlatformTypeEnum;
