import { createRequestMark } from "./performance";
export declare enum API_TYPE {
    FETCH = "fetch",
    XHR = "xhr"
}
export declare const requestMetadata: Map<string, {
    url: string;
    method: string;
    type: API_TYPE;
    status?: number;
    success?: boolean;
    startTime: number;
    performanceMark?: ReturnType<typeof createRequestMark>;
}>;
declare function setupListenerApi(): void;
declare function disableListenerApi(): void;
declare const _default: {
    setupListenerApi: typeof setupListenerApi;
    disableListenerApi: typeof disableListenerApi;
};
export default _default;
