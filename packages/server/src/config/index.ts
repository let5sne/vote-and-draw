import dotenv from 'dotenv';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

// ES module compatible __dirname
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load .env from server package directory
const envPath = resolve(__dirname, '../../.env');
console.log('[Config] Loading .env from:', envPath);
const result = dotenv.config({ path: envPath });
console.log('[Config] MOBILE_CLIENT_URL:', process.env.MOBILE_CLIENT_URL);

export const config = {
  // Server
  port: parseInt(process.env.PORT || '3000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  isDev: process.env.NODE_ENV !== 'production',

  // CORS
  corsOrigins: process.env.CORS_ORIGINS?.split(',') || [
    'http://localhost:5173',
    'http://localhost:5174',
    'http://192.168.1.5:5173',
    'http://192.168.1.5:5174',
  ],

  // Redis
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD || undefined,
    db: parseInt(process.env.REDIS_DB || '0', 10),
  },

  // MySQL (via Prisma)
  databaseUrl: process.env.DATABASE_URL || 'mysql://root:password@localhost:3306/gala',

  // JWT (for session tokens)
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-change-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '24h',
  adminAccessCode: process.env.ADMIN_ACCESS_CODE || '',
  adminTokenTtlSeconds: parseInt(process.env.ADMIN_TOKEN_TTL || '43200', 10), // 12 hours

  // Mobile client URL (for QR code generation)
  mobileClientUrl: process.env.MOBILE_CLIENT_URL || 'http://192.168.1.5:5174',

  // Socket.io
  socket: {
    pingTimeout: 10000,
    pingInterval: 5000,
    maxHttpBufferSize: 1e6, // 1MB
  },

  // Voting
  voting: {
    maxVotesPerUser: 7,
    lockTtlMs: 5000,
  },

  // Sync
  sync: {
    batchSize: 100,
    intervalMs: 1000,
  },

  // WeChat Open Platform (PC扫码登录，暂不使用)
  wechat: {
    appId: process.env.WECHAT_APP_ID || '',
    appSecret: process.env.WECHAT_APP_SECRET || '',
    redirectUri: process.env.WECHAT_REDIRECT_URI || '',
  },

  // WeChat MP (公众号网页授权)
  wechatMp: {
    appId: process.env.WECHAT_MP_APP_ID || '',
    appSecret: process.env.WECHAT_MP_APP_SECRET || '',
    redirectAllowlist: (process.env.WECHAT_MP_REDIRECT_ALLOWLIST || '')
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean),
  },
} as const;

export type Config = typeof config;
