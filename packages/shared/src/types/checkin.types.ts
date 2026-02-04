// Checkin Wall & Shake Types

/**
 * 签到用户信息
 */
export interface CheckinUser {
  id: string;
  name: string;
  avatar?: string;
  shakeCount: number;
  checkinTime: number;
}

/**
 * 签到墙同步数据
 */
export interface CheckinWallSyncPayload {
  users: CheckinUser[];
  totalCount: number;
}

/**
 * 用户加入签到墙事件
 */
export interface CheckinUserJoinPayload {
  user: CheckinUser;
}

/**
 * 用户信息更新事件（头像、摇动次数等）
 */
export interface CheckinUserUpdatePayload {
  userId: string;
  avatar?: string;
  shakeCount?: number;
}

/**
 * 摇一摇计数事件
 */
export interface ShakeCountPayload {
  userId: string;
  count: number;
}

/**
 * 摇一摇更新广播
 */
export interface ShakeUpdatePayload {
  userId: string;
  userName: string;
  avatar?: string;
  shakeCount: number;
}

/**
 * 摇一摇排行榜
 */
export interface ShakeLeaderboardPayload {
  leaderboard: Array<{
    userId: string;
    userName: string;
    avatar?: string;
    shakeCount: number;
    rank: number;
  }>;
}

/**
 * 头像更新事件
 */
export interface AvatarUpdatedPayload {
  userId: string;
  avatar: string;
}
