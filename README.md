# 年会互动大屏系统

> 马年国潮版 · 企业年会实时互动系统

公司年会互动投票与抽奖系统，采用国潮赤金主题设计，支持 150+ 人高并发实时互动。系统包含移动端投票 H5、大屏实时展示、导演控制台三大模块，通过 WebSocket 实现实时数据同步。

## 目录

- [功能特性](#功能特性)
- [技术架构](#技术架构)
- [项目结构](#项目结构)
- [快速开始](#快速开始)
- [核心功能详解](#核心功能详解)
- [高并发设计](#高并发设计)
- [部署指南](#部署指南)
- [测试](#测试)
- [设计规范](#设计规范)
- [开发指南](#开发指南)
- [常见问题](#常见问题)

---

## 功能特性

### 🎯 节目投票系统

- **7 种奖项类别**：最佳创意、最佳视觉、最佳气氛、最佳表演、最佳团队、最受欢迎、最具潜力
- **印章式投票交互**：点击印章 → 选择节目 → 盖章动画 + 触觉反馈
- **乐观 UI 即时反馈**：断网环境也能立即响应，后台静默同步
- **大屏赛马动画**：实时展示投票热度，热度越高马匹身位越靠前
- **投票撤回与重投**：支持撤销已投票种，重新选择节目

### 🎰 幸运抽奖系统

- **4 轮抽奖规则**：
  - 第一轮：60-70 后（49 人抽取 7 人）
  - 第二轮：80 后（21 人抽取 3 人）
  - 第三轮：90 后（26 人抽取 4 人）
  - 第四轮：属马人员（9 人抽取 1 人）
- **Excel 名单导入**：自动计算年龄段和生肖标签
- **三段式粒子动效**：
  - 待机：金色文字 3D 旋转灯笼
  - 滚动：粒子风暴，名字高速飞掠
  - 揭晓：红色卷轴展开，中奖者弹出
- **音效同步**：自动播放抽奖音乐与中奖锣鼓音效

### 📱 微信扫码登录

- 大屏显示微信开放平台授权二维码
- 用户扫码授权，自动获取 openid 完成登录
- WebSocket 实时状态同步，无需手动输入信息
- 支持断线自动重连

### 🎛️ 导演控制台

- **全流程控制**：投票开关、抽奖控制、BGM 播放
- **实时数据监控**：在线人数、投票统计、抽奖进度
- **抽奖名单管理**：Excel 导入、自动标签计算、去重处理
- **响应式设计**：支持 H5 操作，移动端友好

---

## 技术架构

### 技术栈总览

| 层级 | 技术 | 版本 | 说明 |
|------|------|------|------|
| **包管理** | pnpm | 9.15.0 | Monorepo 管理 |
| **前端框架** | Vue + TypeScript | 3.5 / 5.7 | 组合式 API + 类型安全 |
| **构建工具** | Vite | 6.0 | 快速开发与构建 |
| **状态管理** | Pinia | 2.3 | 客户端状态管理 |
| **UI 组件** | Vant | 4.9 | 移动端组件库 |
| **动画引擎** | Pixi.js + GSAP | 8.6 / 3.12 | 高性能 Canvas 粒子动效 |
| **音频处理** | Howler.js | 2.2 | 音效管理 |
| **实时通信** | Socket.io | 4.8 | WebSocket 长连接 |
| **后端框架** | Express + TypeScript | 4.21 / 5.7 | REST API + WebSocket |
| **数据库** | MySQL | 8.0 | 持久化存储 |
| **缓存** | Redis | 7 | 高并发计数 + 分布式锁 |
| **ORM** | Prisma | 6.2 | 类型安全的数据库访问 |
| **反向代理** | Caddy | - | 自动 HTTPS + 静态资源 |
| **容器化** | Docker Compose | 3.8 | 一键部署 |

### 架构设计

```
┌─────────────────────────────────────────────────────────────┐
│                        用户层                                │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │  移动端 H5   │  │   大屏端     │  │  导演控制台  │      │
│  │  Vue 3/Vant  │  │ Vue 3/Pixi   │  │  Vue 3/Vant  │      │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘      │
└─────────┼─────────────────┼─────────────────┼───────────────┘
          │                 │                 │
          └─────────────────┼─────────────────┘
                            │
                    ┌───────▼────────┐
                    │  WebSocket     │
                    │  Socket.io     │
                    └───────┬────────┘
                            │
          ┌─────────────────┼─────────────────┐
          │                 │                 │
    ┌─────▼─────┐   ┌──────▼──────┐   ┌──────▼──────┐
    │   Redis   │   │   Express   │   │   MySQL    │
    │  缓存层   │◄──┤   API 层    │──►│  持久化层  │
    │           │   │             │   │            │
    └───────────┘   └─────────────┘   └─────────────┘
```

---

## 项目结构

### Monorepo 结构

```
company-celebration2/
├── packages/
│   ├── client-mobile/          # 移动端 H5
│   │   ├── src/
│   │   │   ├── views/          # 页面组件
│   │   │   ├── components/     # 业务组件
│   │   │   ├── stores/         # Pinia 状态管理
│   │   │   └── composables/    # 组合式函数
│   │   └── package.json
│   │
│   ├── client-screen/          # 大屏端
│   │   ├── src/
│   │   │   ├── views/          # 页面组件
│   │   │   ├── components/     # 业务组件
│   │   │   ├── pixi/           # Pixi.js 粒子系统
│   │   │   └── stores/         # Pinia 状态管理
│   │   └── package.json
│   │
│   ├── server/                 # 后端服务
│   │   ├── src/
│   │   │   ├── routes/         # 路由定义
│   │   │   ├── controllers/    # 控制器
│   │   │   ├── services/       # 业务逻辑
│   │   │   ├── socket/         # WebSocket 处理
│   │   │   ├── middleware/     # 中间件
│   │   │   ├── repositories/   # 数据访问
│   │   │   ├── lua/            # Redis Lua 脚本
│   │   │   └── config/         # 配置文件
│   │   ├── prisma/
│   │   │   └── schema.prisma   # 数据模型定义
│   │   └── package.json
│   │
│   └── shared/                 # 共享代码
│       ├── src/
│       │   ├── types/          # TypeScript 类型定义
│       │   ├── constants/      # 常量配置
│       │   └── utils/          # 工具函数
│       └── package.json
│
├── deploy/                     # 部署配置
│   ├── Caddyfile               # Caddy 配置
│   └── Dockerfile.caddy        # 前端 Docker 镜像
│
├── docker-compose.yml          # Docker Compose 编排
├── pnpm-workspace.yaml         # pnpm workspace 配置
├── tsconfig.base.json          # TypeScript 基础配置
├── README.md                   # 项目文档
├── DEPLOY.md                   # 部署指南
└── 年会互动大屏系统需求规格说明书.md  # 需求文档
```

### 关键文件索引

**后端核心：**
- 主入口：`packages/server/src/index.ts`
- Socket 服务：`packages/server/src/socket/index.ts`
- 投票服务：`packages/server/src/services/voting.engine.ts`
- 抽奖服务：`packages/server/src/services/lottery.service.ts`
- 数据模型：`packages/server/prisma/schema.prisma`

**前端核心：**
- 移动端主页：`packages/client-mobile/src/views/VotingPage.vue`
- 投票 Dock：`packages/client-mobile/src/components/VotingDock.vue`
- 大屏主页：`packages/client-screen/src/views/MainDisplay.vue`
- 粒子系统：`packages/client-screen/src/pixi/LotteryMachine.ts`

**共享代码：**
- 投票常量：`packages/shared/src/constants/voting.ts`
- 抽奖常量：`packages/shared/src/constants/draw.ts`
- 类型定义：`packages/shared/src/types/`

---

## 快速开始

### 环境要求

- **Node.js** >= 20.0.0
- **pnpm** >= 9.0.0
- **Redis** 7+
- **MySQL** 8.0+

### 安装依赖

```bash
# 克隆项目
git clone <repository-url>
cd company-celebration2

# 安装依赖
pnpm install
```

### 环境配置

创建 `.env` 文件：

```env
# 数据库配置
DATABASE_URL=mysql://gala_user:gala_pass@localhost:3306/gala_db

# Redis 配置
REDIS_HOST=localhost
REDIS_PORT=6379

# JWT 配置
JWT_SECRET=your-secret-key-here

# 微信开放平台配置（可选）
WECHAT_APP_ID=your-wechat-app-id
WECHAT_APP_SECRET=your-wechat-app-secret
WECHAT_REDIRECT_URI=https://your-domain.com/callback

# 管理员访问码
ADMIN_ACCESS_CODE=your-admin-code

# 前端构建配置
VITE_API_URL=http://localhost:3001
VITE_SOCKET_URL=http://localhost:3001
VITE_MOBILE_URL=http://localhost:5174
```

### 启动开发服务

```bash
# 启动所有服务（服务端 + 大屏端 + 移动端）
pnpm dev

# 或分别启动
pnpm dev:server   # 后端服务 :3001
pnpm dev:screen   # 大屏端 :5173
pnpm dev:mobile   # 移动端 :5174

# 停止所有服务
pnpm stop
```

### 构建生产版本

```bash
# 构建所有包
pnpm build

# 或分别构建
pnpm build:shared  # 构建共享包
pnpm --filter @gala/server build
pnpm --filter @gala/client-screen build
pnpm --filter @gala/client-mobile build
```

### 访问地址

| 端点 | 开发环境 | 生产环境 |
|------|----------|----------|
| 移动端 | http://localhost:5174 | https://your-domain.com/ |
| 大屏端 | http://localhost:5173 | https://your-domain.com/screen |
| 导演控制台 | http://localhost:5173/admin | https://your-domain.com/screen/admin |
| API 服务 | http://localhost:3001 | https://your-domain.com/api |

---

## 核心功能详解

### 节目投票系统

#### 业务规则

- **票权机制**：每位用户拥有 7 张不同属性的选票
- **互斥逻辑**：
  - 单人单票：同一节目只能投 1 张票
  - 票种唯一：每种票只有 1 张
- **获胜判定**：各奖项得票最高者获奖

#### 技术实现

**1. 乐观 UI（Optimistic UI）**
```typescript
// 移动端投票流程
1. 用户点击印章 → 选中印章放大
2. 用户点击节目 → 立即显示盖章动画
3. 触发触觉反馈 navigator.vibrate(50)
4. 后台静默发送投票请求
5. 失败时自动回滚并提示
```

**2. Redis 高并发设计**
```typescript
// Redis 数据结构
vote:count:{programId}:{ticketType}  → 原子计数器 (String)
vote:user:{userId}:tickets           → 用户票务分配 (Hash)
vote:user:{userId}:programs          → 已投票节目集合 (Set)
vote:leaderboard:{ticketType}        → 排行榜 (Sorted Set)
```

**3. Lua 脚本保证原子性**
- 使用 Lua 脚本实现分布式锁 + 原子操作
- 防止并发条件下的票数超卖

### 幸运抽奖系统

#### 抽奖规则

| 轮次 | 时间 | 筛选条件 | 基数 | 中奖名额 |
|------|------|---------|------|---------|
| 第一轮 | 13:30 | 1960 ≤ Year ≤ 1979 | 49人 | 7人 |
| 第二轮 | 14:00 | 1980 ≤ Year ≤ 1989 | 21人 | 3人 |
| 第三轮 | 14:30 | Year ≥ 1990 | 26人 | 4人 |
| 第四轮 | 15:00 | 属马人员 | 9人 | 1人 |

#### 生肖算法

```typescript
function isHorseYear(year: number): boolean {
  return (year - 1906) % 12 === 0;
}
// 覆盖：1966, 1978, 1990, 2002...
```

#### 大屏动效

1. **待机阶段**：金色文字构成的 3D 旋转灯笼/球体
2. **滚动阶段**：灯笼炸裂，粒子风暴，名字高速飞掠
3. **揭晓阶段**：粒子汇聚，红色卷轴展开，中奖者弹出

---

## 高并发设计

### 并发要求

- 支持 150 人在 5 秒内同时投票
- QPS > 1000
- 弱网环境下的乐观 UI 体验

### 性能优化策略

**1. Redis 缓存优先**
- 投票计数全部存储在 Redis
- MySQL 仅用于持久化（异步同步）

**2. Socket.io 水平扩展**
```typescript
// Redis Adapter 支持多实例
io.adapter(createAdapter(pubClient, subClient));
```

**3. WebSocket 优化配置**
```typescript
{
  pingTimeout: 60000,
  pingInterval: 25000,
  maxHttpBufferSize: 1e6,
  perMessageDeflate: false,  // 禁用压缩减少 CPU
  transports: ['websocket', 'polling']
}
```

**4. 分布式锁**
- 使用 Redis SET + NX + EX 实现分布式锁
- 防止重复投票

---

## 部署指南

### Docker 部署

项目支持 Docker 一键部署，使用 Caddy 自动管理 SSL 证书。

```bash
# 配置域名
sed -i 's/your-domain.com/你的域名/g' deploy/Caddyfile

# 启动服务
docker-compose up -d --build

# 查看日志
docker-compose logs -f

# 停止服务
docker-compose down
```

### 环境变量配置

```env
# 数据库配置
MYSQL_ROOT_PASSWORD=your-root-password
MYSQL_DATABASE=gala_db
MYSQL_USER=gala_user
MYSQL_PASSWORD=gala_password

# Redis 配置
REDIS_HOST=redis
REDIS_PORT=6379

# JWT 配置
JWT_SECRET=your-production-secret

# 微信配置
WECHAT_APP_ID=your-wechat-app-id
WECHAT_APP_SECRET=your-wechat-app-secret
WECHAT_REDIRECT_URI=https://your-domain.com/callback

# 跨域配置
CORS_ORIGINS=https://your-domain.com,https://www.your-domain.com

# 前端配置
VITE_API_URL=https://your-domain.com/api
VITE_SOCKET_URL=https://your-domain.com
VITE_MOBILE_URL=https://your-domain.com
```

### 公众号网页授权配置（可选）

若启用微信内 H5 授权登录，请在环境变量中配置：

```env
WECHAT_MP_APP_ID=your-mp-app-id
WECHAT_MP_APP_SECRET=your-mp-app-secret
WECHAT_MP_REDIRECT_ALLOWLIST=your-domain.com,www.your-domain.com
```

详细部署说明请参考 [DEPLOY.md](./DEPLOY.md)。

---

## 测试

### 单元测试

```bash
# 运行所有测试
pnpm test

# 运行特定包的测试
pnpm --filter @gala/server test
```

### 负载测试

使用 Artillery 进行压力测试：

```bash
# 标准测试
pnpm --filter @gala/server test:load

# 峰值测试
pnpm --filter @gala/server test:load:peak

# 压力测试
pnpm --filter @gala/server test:load:stress

# 生成测试报告
pnpm --filter @gala/server test:load:report
```

### 测试场景

- **标准场景**：模拟 100 并发用户，持续 60 秒
- **峰值场景**：模拟 200 并发用户，持续 30 秒
- **压力场景**：模拟 300 并发用户，持续 20 秒
- ** gala 场景**：模拟真实年会场景，150 用户脉冲式投票

---

## 设计规范

### 配色方案

| 名称 | 色值 | RGB | 用途 |
|------|------|-----|------|
| 丹砂红 | `#C21F30` | 194, 31, 48 | 主色调、背景 |
| 香槟金 | `#F0C239` | 240, 194, 57 | 强调色、印章、描边 |
| 金色深 | `#D4A84B` | 212, 168, 75 | 次要强调 |
| 文字浅 | `#F5E6D3` | 245, 230, 211 | 主要文字 |
| 文字暗 | `#A8A8A8` | 168, 168, 168 | 次要文字 |

### 视觉风格

- **主题**：国潮·赤金 (Guochao Red & Gold)
- **质感**：红色磨砂玻璃 (Red Glassmorphism)
- **装饰**：金色极细描边 + 粒子流光
- **字体**：标题使用粗体，正文使用常规字重

### 交互规范

- **点击反馈**：所有可点击元素必须有视觉反馈
- **触觉反馈**：关键操作触发震动（移动端）
- **动画时长**：微交互 200-300ms，转场 400-500ms
- **乐观 UI**：用户操作立即响应，后台静默处理

---

## 开发指南

### 代码规范

```bash
# 代码检查
pnpm lint

# 自动修复
pnpm lint:fix

# 代码格式化
pnpm format

# 类型检查
pnpm typecheck
```

### Git 提交规范

```
feat: 新功能
fix: 修复 bug
docs: 文档更新
style: 代码格式调整
refactor: 重构
test: 测试相关
chore: 构建/工具相关
```

### 开发流程

1. 创建功能分支：`git checkout -b feat/your-feature`
2. 开发并提交代码
3. 运行测试：`pnpm test`
4. 代码检查：`pnpm lint`
5. 提交 PR 并等待 Code Review

---

## 常见问题

### Q: 如何重置投票数据？

```bash
# 连接到 Redis
redis-cli

# 清空投票相关数据
FLUSHDB

# 或通过管理控制台重置
```

### Q: 如何导入抽奖名单？

1. 准备 Excel 文件，包含：岗位、姓名、年份
2. 在导演控制台上传文件
3. 系统自动计算年龄段和生肖标签
4. 确认导入结果

### Q: WebSocket 连接失败？

检查以下几点：
- 确保 Redis 服务正常运行
- 检查防火墙设置
- 验证 CORS 配置
- 查看浏览器控制台错误信息

### Q: 如何配置微信登录？

1. 注册微信开放平台账号
2. 创建网站应用，获取 AppID 和 AppSecret
3. 配置授权回调域名
4. 在环境变量中配置相关参数

---

## 相关文档

- [部署指南](./DEPLOY.md)
- [需求规格说明书](./年会互动大屏系统需求规格说明书.md)
- [测试清单](./测试清单.md)
- [联调测试方案](./联调测试方案.md)

---

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
