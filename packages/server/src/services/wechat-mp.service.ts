import { randomUUID } from 'crypto';
import { config } from '../config';
import { logger } from '../utils/logger';
import { createSessionToken } from '../utils/auth';
import { redis } from '../config/redis';
import type { WechatAccessTokenResponse, WechatUserInfo } from '@gala/shared/types';

const SESSION_TOKEN_TTL = 24 * 60 * 60; // 24 hours
const STATE_TTL = 5 * 60; // 5 minutes
const STATE_PREFIX = 'wechat_mp:state:';

/**
 * 微信公众号网页授权服务
 * 用于在微信内H5页面进行OAuth授权登录
 */
class WechatMpService {
  private readonly appId: string;
  private readonly appSecret: string;

  constructor() {
    this.appId = config.wechatMp.appId;
    this.appSecret = config.wechatMp.appSecret;
  }

  /**
   * 检查公众号配置是否有效
   */
  isConfigured(): boolean {
    return !!(this.appId && this.appSecret);
  }

  /**
   * 生成公众号网页授权URL
   * @param redirectUri 授权后回调地址
   * @param state 状态参数，用于防止CSRF
   * @param scope 授权作用域: snsapi_base(静默授权) 或 snsapi_userinfo(需用户确认)
   */
  generateAuthUrl(
    redirectUri: string,
    state: string,
    scope: 'snsapi_base' | 'snsapi_userinfo' = 'snsapi_base'
  ): string {
    const baseUrl = 'https://open.weixin.qq.com/connect/oauth2/authorize';
    const params = new URLSearchParams({
      appid: this.appId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: scope,
      state: state,
    });
    return `${baseUrl}?${params.toString()}#wechat_redirect`;
  }

  /**
   * 创建并保存state（防止CSRF）
   */
  async createState(): Promise<string> {
    const state = randomUUID();
    await redis.setex(`${STATE_PREFIX}${state}`, STATE_TTL, '1');
    return state;
  }

  /**
   * 校验并消费state
   */
  async validateState(state: string): Promise<boolean> {
    try {
      const key = `${STATE_PREFIX}${state}`;
      const exists = await redis.get(key);
      if (!exists) return false;
      await redis.del(key);
      return true;
    } catch (error) {
      logger.error({ error }, 'Failed to validate WeChat MP state');
      return false;
    }
  }

  /**
   * 用code换取access_token和openid
   */
  async getAccessToken(code: string): Promise<{
    success: boolean;
    data?: { openid: string; accessToken: string };
    error?: string;
  }> {
    try {
      const url = 'https://api.weixin.qq.com/sns/oauth2/access_token';
      const params = new URLSearchParams({
        appid: this.appId,
        secret: this.appSecret,
        code: code,
        grant_type: 'authorization_code',
      });

      const response = await fetch(`${url}?${params.toString()}`);
      const data = (await response.json()) as WechatAccessTokenResponse;

      if (data.errcode) {
        logger.error({ errcode: data.errcode, errmsg: data.errmsg }, 'WeChat MP access_token error');
        return { success: false, error: data.errmsg || 'Failed to get access token' };
      }

      if (!data.openid || !data.access_token) {
        return { success: false, error: 'Invalid response from WeChat' };
      }

      logger.info({ openid: data.openid }, 'WeChat MP access_token obtained');

      return {
        success: true,
        data: { openid: data.openid, accessToken: data.access_token },
      };
    } catch (error) {
      logger.error({ error }, 'Failed to get WeChat MP access token');
      return { success: false, error: 'Failed to get access token' };
    }
  }

  /**
   * 获取用户信息（snsapi_userinfo时可用）
   */
  async getUserInfo(accessToken: string, openid: string): Promise<WechatUserInfo | null> {
    try {
      const url = 'https://api.weixin.qq.com/sns/userinfo';
      const params = new URLSearchParams({
        access_token: accessToken,
        openid: openid,
        lang: 'zh_CN',
      });

      const response = await fetch(`${url}?${params.toString()}`);
      const data = (await response.json()) as { errcode?: number; errmsg?: string } & WechatUserInfo;

      if (data.errcode) {
        logger.error({ errcode: data.errcode, errmsg: data.errmsg }, 'WeChat MP userinfo error');
        return null;
      }

      return data as WechatUserInfo;
    } catch (error) {
      logger.error({ error }, 'Failed to get WeChat MP user info');
      return null;
    }
  }

  /**
   * 用code完成登录，返回sessionToken
   */
  async login(code: string): Promise<{
    success: boolean;
    data?: {
      openid: string;
      sessionToken: string;
      userId: string;
      userName: string;
      userInfo?: WechatUserInfo;
    };
    error?: string;
  }> {
    try {
      // 用code换取access_token
      const tokenResult = await this.getAccessToken(code);
      if (!tokenResult.success || !tokenResult.data) {
        return { success: false, error: tokenResult.error };
      }

      const { openid, accessToken } = tokenResult.data;

      // 尝试获取用户信息（如果是snsapi_userinfo授权）
      const userInfo = await this.getUserInfo(accessToken, openid);

      // 生成用户ID和名称
      const userId = `wx_${openid.slice(0, 16)}`;
      const userName = userInfo?.nickname || `微信用户_${openid.slice(-6)}`;

      // 创建session token
      const sessionToken = await createSessionToken(
        { userId, userName, openid, role: 'user' },
        SESSION_TOKEN_TTL
      );

      logger.info({ openid, userId }, 'WeChat MP login successful');

      return {
        success: true,
        data: {
          openid,
          sessionToken,
          userId,
          userName,
          userInfo: userInfo || undefined,
        },
      };
    } catch (error) {
      logger.error({ error }, 'Failed to process WeChat MP login');
      return { success: false, error: 'Failed to process login' };
    }
  }
}

export const wechatMpService = new WechatMpService();
