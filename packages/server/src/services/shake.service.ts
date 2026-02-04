import { redis } from '../config/redis';
import { logger } from '../utils/logger';

const SHAKE_COUNTS_KEY = 'shake:counts';
const SHAKE_LEADERBOARD_KEY = 'shake:leaderboard';
const SHAKE_RATE_LIMIT_PREFIX = 'shake:rate:';
const MAX_REQUESTS_PER_SECOND = 5;

/**
 * Lua 脚本：原子操作更新计数 + 限流检查
 * KEYS[1]: shake:counts (Hash)
 * KEYS[2]: shake:leaderboard (Sorted Set)
 * KEYS[3]: shake:rate:{userId} (限流 key)
 * ARGV[1]: userId
 * ARGV[2]: increment
 * ARGV[3]: maxPerSecond
 *
 * 返回: [newCount, currentRate] 或 [-1, currentRate] 表示被限流
 */
const SHAKE_LUA_SCRIPT = `
local hashKey = KEYS[1]
local sortedSetKey = KEYS[2]
local rateLimitKey = KEYS[3]
local userId = ARGV[1]
local increment = tonumber(ARGV[2])
local maxPerSecond = tonumber(ARGV[3])

-- 检查限流
local currentRate = redis.call('INCR', rateLimitKey)
if currentRate == 1 then
  redis.call('EXPIRE', rateLimitKey, 1)
end
if currentRate > maxPerSecond then
  return {-1, currentRate}
end

-- 原子更新计数和排行榜
local newCount = redis.call('HINCRBY', hashKey, userId, increment)
redis.call('ZADD', sortedSetKey, newCount, userId)
return {newCount, currentRate}
`;

/**
 * 摇一摇计数服务
 * 使用 Redis Hash 存储每个用户的摇动次数
 */
class ShakeService {
  /**
   * 增加用户摇动次数（带限流）
   * @returns newCount 或 -1 表示被限流
   */
  async incrementShakeCount(userId: string, increment: number = 1): Promise<number> {
    try {
      const rateLimitKey = `${SHAKE_RATE_LIMIT_PREFIX}${userId}`;
      const result = await redis.eval(
        SHAKE_LUA_SCRIPT,
        3,
        SHAKE_COUNTS_KEY,
        SHAKE_LEADERBOARD_KEY,
        rateLimitKey,
        userId,
        increment.toString(),
        MAX_REQUESTS_PER_SECOND.toString()
      ) as [number, number];

      const [newCount, currentRate] = result;

      if (newCount === -1) {
        logger.debug({ userId, currentRate }, 'Shake rate limited');
      }

      return newCount;
    } catch (error) {
      logger.error({ error, userId }, 'Failed to increment shake count');
      throw error;
    }
  }

  /**
   * 获取用户摇动次数
   */
  async getShakeCount(userId: string): Promise<number> {
    try {
      const count = await redis.hget(SHAKE_COUNTS_KEY, userId);
      return count ? parseInt(count, 10) : 0;
    } catch (error) {
      logger.error({ error, userId }, 'Failed to get shake count');
      return 0;
    }
  }

  /**
   * 获取所有用户的摇动次数
   */
  async getAllShakeCounts(): Promise<Record<string, number>> {
    try {
      const counts = await redis.hgetall(SHAKE_COUNTS_KEY);
      const result: Record<string, number> = {};
      for (const [userId, count] of Object.entries(counts)) {
        result[userId] = parseInt(count, 10);
      }
      return result;
    } catch (error) {
      logger.error({ error }, 'Failed to get all shake counts');
      return {};
    }
  }

  /**
   * 获取摇动排行榜（按摇动次数降序）
   */
  async getLeaderboard(limit: number = 100): Promise<Array<{ userId: string; shakeCount: number; rank: number }>> {
    try {
      // 使用 ZREVRANGE 获取降序排列的用户
      const results = await redis.zrevrange(SHAKE_LEADERBOARD_KEY, 0, limit - 1, 'WITHSCORES');
      const leaderboard: Array<{ userId: string; shakeCount: number; rank: number }> = [];

      for (let i = 0; i < results.length; i += 2) {
        leaderboard.push({
          userId: results[i],
          shakeCount: parseInt(results[i + 1], 10),
          rank: Math.floor(i / 2) + 1,
        });
      }

      return leaderboard;
    } catch (error) {
      logger.error({ error }, 'Failed to get shake leaderboard');
      return [];
    }
  }

  /**
   * 获取用户排名
   */
  async getUserRank(userId: string): Promise<number | null> {
    try {
      const rank = await redis.zrevrank(SHAKE_LEADERBOARD_KEY, userId);
      return rank !== null ? rank + 1 : null;
    } catch (error) {
      logger.error({ error, userId }, 'Failed to get user rank');
      return null;
    }
  }

  /**
   * 重置所有摇动数据
   */
  async resetAll(): Promise<void> {
    try {
      await redis.del(SHAKE_COUNTS_KEY);
      await redis.del(SHAKE_LEADERBOARD_KEY);
      logger.info('Shake data reset');
    } catch (error) {
      logger.error({ error }, 'Failed to reset shake data');
      throw error;
    }
  }
}

export const shakeService = new ShakeService();
