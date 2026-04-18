interface WriteListConfig {
    uidList: number[];
    cidList: string[];
    pathList: string[];
}
declare const _default: {
    onSync: () => void;
    closeSync: () => void;
    getWriteListConfig: () => WriteListConfig;
    DEBUG_INFO_URL: string;
};
export default _default;
