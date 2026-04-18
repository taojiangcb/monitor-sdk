declare function call(api: string, params?: any, callback?: (result: any) => void): any;
declare function getSessionId(): string;
declare function getClientId(): string;
declare const _default: {
    getSessionId: typeof getSessionId;
    getClientId: typeof getClientId;
    call: typeof call;
};
export default _default;
