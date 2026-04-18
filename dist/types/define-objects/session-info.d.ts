/** 会话信息 */
export interface SessionInfo {
    /** 会话 ID */
    sessionId: string;
    /** 会话开始时间（时间戳） */
    sessionStartTime: number;
    /** 会话持续时间（秒） */
    sessionDuration: number;
    lastActive: number;
}
