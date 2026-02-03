// WeChat Open Platform login types

export interface WechatLoginState {
  state: string;
  pcSocketId: string;
  createdAt: number;
  expiresAt: number;
}

export interface WechatLoginResponse {
  success: boolean;
  data?: {
    authUrl: string;
    state: string;
    expiresAt: number;
  };
  error?: string;
}

export interface WechatCallbackResult {
  success: boolean;
  openid?: string;
  pcSocketId?: string;
  error?: string;
}

export interface WechatAccessTokenResponse {
  access_token?: string;
  expires_in?: number;
  refresh_token?: string;
  openid?: string;
  scope?: string;
  errcode?: number;
  errmsg?: string;
}

export interface WechatUserInfo {
  openid: string;
  nickname?: string;
  sex?: number;
  province?: string;
  city?: string;
  country?: string;
  headimgurl?: string;
  privilege?: string[];
  unionid?: string;
}

export interface WechatLoginSuccessPayload {
  openid: string;
  sessionToken: string;
  userId: string;
  userInfo?: WechatUserInfo;
}
