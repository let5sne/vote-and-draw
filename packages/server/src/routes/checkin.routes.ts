import { Router, Request, Response } from 'express';
import { redis } from '../config/redis';
import { shakeService } from '../services/shake.service';
import { logger } from '../utils/logger';

const router = Router();

const CHECKIN_USERS_KEY = 'checkin:users';

/**
 * GET /api/checkin/users
 * 获取所有签到用户列表
 */
router.get('/users', async (_req: Request, res: Response) => {
  try {
    const usersData = await redis.hgetall(CHECKIN_USERS_KEY);
    const shakeCounts = await shakeService.getAllShakeCounts();

    const users = Object.entries(usersData).map(([id, data]) => {
      const user = JSON.parse(data);
      return {
        ...user,
        shakeCount: shakeCounts[id] || 0,
      };
    });

    // 按摇动次数降序排列
    users.sort((a, b) => b.shakeCount - a.shakeCount);

    return res.json({
      success: true,
      data: {
        users,
        totalCount: users.length,
      },
    });
  } catch (error) {
    logger.error({ error }, 'Failed to get checkin users');
    return res.status(500).json({
      success: false,
      error: 'Internal server error',
    });
  }
});

/**
 * GET /api/checkin/leaderboard
 * 获取摇一摇排行榜
 */
router.get('/leaderboard', async (req: Request, res: Response) => {
  try {
    const limit = parseInt(req.query.limit as string) || 50;
    const leaderboard = await shakeService.getLeaderboard(limit);

    // 补充用户信息
    const usersData = await redis.hgetall(CHECKIN_USERS_KEY);
    const enrichedLeaderboard = leaderboard.map((entry) => {
      const userData = usersData[entry.userId];
      const user = userData ? JSON.parse(userData) : { name: '未知用户' };
      return {
        ...entry,
        userName: user.name,
        avatar: user.avatar,
      };
    });

    return res.json({
      success: true,
      data: {
        leaderboard: enrichedLeaderboard,
      },
    });
  } catch (error) {
    logger.error({ error }, 'Failed to get shake leaderboard');
    return res.status(500).json({
      success: false,
      error: 'Internal server error',
    });
  }
});

export default router;
