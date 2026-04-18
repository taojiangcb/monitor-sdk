interface OriginalConsole {
    log: (...args: any[]) => void;
    warn: (...args: any[]) => void;
    error: (...args: any[]) => void;
    info: (...args: any[]) => void;
    debug: (...args: any[]) => void;
}
/**
 * 覆盖 console 方法来监控日志输出
 */
export declare function overrideConsole(): void;
/**
 * 恢复原始的 console 方法
 */
export declare function restoreConsole(): void;
/**
 * 获取原始的 console 方法
 */
export declare function getOriginalConsole(): OriginalConsole;
export {};
