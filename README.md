# 星辰物语 · CodeM 多角色演示项目

> 游戏服务端（抽卡 / MMO）Demo —— 用于展示 CodeM 在不同角色下的能力场景。

## 技术栈

- **Monorepo**：pnpm workspaces
- **后端**：Express + Prisma + SQLite（`packages/server`）
- **前端**：React + Vite + Recharts（`packages/web`）
- **共享类型**：`packages/shared`

## 快速开始

```bash
# 安装依赖
pnpm install

# 初始化数据库（生成 client + 建表 + 种子数据）
pnpm db:setup && pnpm seed

# 启动前后端（分别开两个终端，或用下方一行起两个）
pnpm dev:server   # → http://localhost:3001
pnpm dev:web      # → http://localhost:5173
```

> **macOS 注意**：若 Prisma 引擎报 `code signature ... not valid` 错误，
> 说明当前 node 进程的签名与 Prisma 引擎不兼容（常见于自定义 node 路径）。
> 换用系统 node（如 `/usr/local/bin/node`）即可：
> ```bash
> export PATH=/usr/local/bin:$PATH
> pnpm db:setup && pnpm seed
> ```

## 业务模块

| 模块 | API 前缀 | 前端页面 | 说明 |
|------|----------|----------|------|
| 玩家账号 | `/api/players` | `/` | 注册 / 查看背包 |
| 抽卡 | `/api/gacha` | `/gacha` | 单抽 / 十连，概率公示 |
| 战斗 | `/api/battle` | `/battle` | PvP 回合制，ELO 积分 |
| 排行榜 | `/api/ranking` | `/ranking` | 等级 / 战力 / 竞技榜 |
| 公会 | `/api/guilds` | `/guilds` | 创建 / 加入 / 成员 |
| 充值 | `/api/recharge` | `/recharge` | 模拟下单 + 支付到账 |
| Admin | `/api/admin` | `/admin` | 仪表盘 + 图表 |

## 分支说明

| 分支 | 场景 | 受众角色 | 类型 |
|------|------|----------|------|
| `main` | 干净基线 | — | 可跑项目 |
| `demo/bug-gacha-race` | 1-A 抽卡并发刷钻石 | 开发者 | 核心可跑 |
| `demo/feature-guild-war` | 2-A 新增公会战 | 技术管理者 | 核心可跑 |
| `demo/feature-admin-dashboard` | 2-B admin 仪表盘 | 技术管理者 | 核心可跑 |
| `demo/refactor-legacy-ranking` | 4-A 排行榜 legacy 重构 | 产品/混合 | 核心可跑 |

## 演示场景索引

### 核心可跑场景（5 个）

| 编号 | 场景 | 分支 | 演示指令 |
|------|------|------|----------|
| **1-A** | 抽卡并发刷钻石 Bug 修复 | `demo/bug-gacha-race` | 切分支 → 跑复现脚本 → 定位竞态 → 事务修复 → 并发测试通过 |
| **2-A** | 新增公会战功能 | `demo/feature-guild-war` | 切分支 → 一句话指令实现跨 4 包完整 feature |
| **2-B** | admin 数据可视化仪表盘 | `demo/feature-admin-dashboard` | 切分支 → 一句话生成图表 wow moment |
| **3-A** | 从零生成完整抽卡系统 | `main` | 给定业务需求 → 端到端生成（含前端动画） |
| **4-A** | 排行榜 legacy 重构 | `demo/refactor-legacy-ranking` | 切分支 → 拆分 God service + 缓存 + 修 N+1 + 补测试 |

### 剧本场景（6 个）

剧本文档位于 [`docs/scripts/`](./docs/scripts/)，每个含：场景背景 / 演示指令 / 预期执行过程 / 预期输出 / 讲解话术 / 预埋点说明。

| 编号 | 场景 | 受众 | 文档 |
|------|------|------|------|
| **1-B** | 战斗伤害公式修复（暴击系数写反） | 开发者 | [`1-b-battle-crit-fix.md`](./docs/scripts/1-b-battle-crit-fix.md) |
| **1-C** | Prisma 跨大版本升级 | 开发者 | [`1-c-prisma-upgrade.md`](./docs/scripts/1-c-prisma-upgrade.md) |
| **2-C** | 技术债评估报告 | 技术管理者 | [`2-c-tech-debt-report.md`](./docs/scripts/2-c-tech-debt-report.md) |
| **3-B** | 调试"抽不到 SSR"（保底 off-by-one） | 开发者社群 | [`3-b-ssr-pity-debug.md`](./docs/scripts/3-b-ssr-pity-debug.md) |
| **4-B** | 给抽卡模块补集成测试 | 产品/混合 | [`4-b-gacha-integration-test.md`](./docs/scripts/4-b-gacha-integration-test.md) |

## 受众映射表

| 受众 | 关注点 | 推荐场景 |
|------|--------|----------|
| 开发者 / 工程师 | 技术深度、根因定位 | 1-A, 1-B, 1-C |
| 技术管理者 / 决策者 | 可量化 ROI、跨包交付 | 2-A, 2-B, 2-C |
| 开发者社群 / 会议 | wow moment、端到端 | 3-A, 3-B |
| 产品 / 混合 | 工作流最佳实践 | 4-A, 4-B |

## 录屏建议

1. **开场**：先在 `main` 分支 `pnpm dev` 跑起来，展示完整可跑项目
2. **核心场景**：切到对应 demo 分支，按剧本/指令操作
3. **收尾**：回到 `main`，强调"一句话/一条指令"的交付能力

## 项目结构

```
.
├── packages/
│   ├── shared/          # 共享类型
│   ├── server/          # Express + Prisma + SQLite
│   │   ├── prisma/
│   │   │   ├── schema.prisma
│   │   │   └── seed.ts
│   │   ├── src/
│   │   │   ├── routes/  # 7 个业务路由
│   │   │   ├── services/ # gacha / battle / ranking
│   │   │   ├── lib/
│   │   │   ├── app.ts
│   │   │   └── index.ts
│   │   └── tests/
│   └── web/             # React + Vite
│       └── src/
│           ├── pages/   # 7 个页面
│           ├── api.ts
│           └── App.tsx
├── docs/
│   └── scripts/         # 6 个剧本文档
├── pnpm-workspace.yaml
└── package.json
```
