/**
 * 移除对象中的敏感信息（如 token、authorization、password），并避免循环引用
 * @param data 需要处理的数据对象
 * @returns 处理后的对象
 */
export declare function sensitive<T>(data: T): T;
