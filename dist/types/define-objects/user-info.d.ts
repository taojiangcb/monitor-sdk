/** 用户信息 */
export interface UserInfo {
    /** 登录用户 ID（未登录为空或匿名 ID） */
    uid: string;
    /** 匿名 ID，用于未登录用户追踪 */
    clientId: string;
}
