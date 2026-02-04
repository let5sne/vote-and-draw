import { createWriteStream, existsSync, mkdirSync } from 'fs';
import { join } from 'path';
import { pipeline } from 'stream/promises';
import { Readable } from 'stream';
import { logger } from '../utils/logger';

const AVATARS_DIR = join(process.cwd(), 'public', 'avatars');

/**
 * 头像下载和存储服务
 */
class AvatarService {
  constructor() {
    this.ensureAvatarsDir();
  }

  /**
   * 确保头像目录存在
   */
  private ensureAvatarsDir(): void {
    if (!existsSync(AVATARS_DIR)) {
      mkdirSync(AVATARS_DIR, { recursive: true });
      logger.info({ dir: AVATARS_DIR }, 'Created avatars directory');
    }
  }

  /**
   * 从微信 URL 下载头像并保存到本地
   */
  async downloadAvatar(userId: string, avatarUrl: string): Promise<string | null> {
    try {
      if (!avatarUrl) {
        return null;
      }

      // 生成本地文件名
      const filename = `${userId}.jpg`;
      const filepath = join(AVATARS_DIR, filename);

      // 下载头像
      const response = await fetch(avatarUrl);
      if (!response.ok) {
        logger.error({ userId, avatarUrl, status: response.status }, 'Failed to download avatar');
        return null;
      }

      // 保存到本地
      const fileStream = createWriteStream(filepath);
      await pipeline(Readable.fromWeb(response.body as any), fileStream);

      const localUrl = `/avatars/${filename}`;
      logger.info({ userId, localUrl }, 'Avatar downloaded successfully');

      return localUrl;
    } catch (error) {
      logger.error({ error, userId, avatarUrl }, 'Failed to download avatar');
      return null;
    }
  }

  /**
   * 获取用户头像本地路径
   */
  getAvatarPath(userId: string): string | null {
    const filename = `${userId}.jpg`;
    const filepath = join(AVATARS_DIR, filename);

    if (existsSync(filepath)) {
      return `/avatars/${filename}`;
    }
    return null;
  }
}

export const avatarService = new AvatarService();
