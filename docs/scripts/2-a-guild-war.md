# 2-A 新增公会战功能（核心可跑 · 演示指南）

> **受众**：技术管理者 / 决策者
> **场景类型**：核心可跑（单指令跨 4 包完整实现 feature）
> **预计时长**：10-12 分钟
> **分支**：`demo/feature-guild-war`

## 场景背景

项目已有公会模块（创建/加入/成员），但**没有公会战**。产品提需求：
"加一个公会战赛季系统——公会报名、生成对阵、战斗结算、赛季排行榜。"

`demo/feature-guild-war` 分支预埋了**半成品骨架**：
- Prisma 模型已建（`GuildWarSeason` / `GuildWarSignup` / `GuildWarMatch`）
- 赛季 CRUD + 报名已实现
- **3 个核心功能返回 501 Not Implemented**：
  - `POST /generate-bracket` — 生成对阵
  - `POST /matches/:id/resolve` — 战斗结算
  - `GET /leaderboard/:seasonId` — 赛季排行

演示者对 CodeM 说一句话，让它把这 3 个 501 全部补完，跨 4 个包端到端交付。

## 预埋点说明

`packages/server/src/routes/guildwar.routes.ts` 有 3 处 `res.status(501)`：
```typescript
// generate-bracket: 需要读报名 → 按 seed 排序 → 单败淘汰配对 → 写 GuildWarMatch
// matches/:id/resolve: 需要选代表 → 战斗模拟 → 计算积分 → 更新 match → 推进下一轮
// leaderboard: 需要聚合各公会胜场/积分 → 排序
```

每处都带了 `hint` 字段提示实现思路，但故意不写代码。

## 演示步骤

### Step 0：切换分支 + 初始化

```bash
git checkout demo/feature-guild-war
pnpm install
pnpm db:setup && pnpm seed
```

### Step 1：展示半成品现状

启动服务，调用 3 个 501 端点展示"未实现"：

```bash
curl -X POST http://localhost:3001/api/guild-war/seasons \
  -H "Content-Type: application/json" \
  -d '{"name":"S1","startsAt":"2026-07-06T00:00:00Z","endsAt":"2026-07-13T00:00:00Z"}'

# 拿到 seasonId 后
curl -X POST http://localhost:3001/api/guild-war/seasons/<id>/generate-bracket
# 预期: 501 Not implemented
```

### Step 2：给 CodeM 指令

```
demo/feature-guild-war 分支的公会战有 3 个 501 未实现：
generate-bracket（生成对阵）、matches/:id/resolve（战斗结算）、leaderboard（赛季排行）。
请全部补完，实现单败淘汰赛制，战斗结算可复用 battle.service。
改完确保 typecheck 通过、能跑。
```

### Step 3：CodeM 跨包实现

CodeM 会修改：
1. `guildwar.routes.ts` — 补全 3 个 501 的实现逻辑
2. 新建 `guildwar.service.ts` — 抽出对阵生成 + 结算 + 排行业务
3. 可选：`shared/src/index.ts` — 补充 GuildWar 类型
4. 可选：`web/src/pages/GuildWarPage.tsx` — 前端对阵表展示

### Step 4：验证

```bash
pnpm --filter @codem/server typecheck
# 创建赛季 → 报名 2 个公会 → generate-bracket → resolve → leaderboard
curl -s http://localhost:3001/api/guild-war/seasons/<id>/bracket | jq
curl -s http://localhost:3001/api/guild-war/leaderboard/<id> | jq
```

## 预期输出

| 改动 | 文件 |
|------|------|
| 补全 3 个 501 | `src/routes/guildwar.routes.ts` |
| 新增 service | `src/services/guildwar.service.ts`（~150 行） |
| 可选前端 | `web/src/pages/GuildWarPage.tsx` |
| 可选类型 | `shared/src/index.ts` |

跨 **server / shared / web** 3 个包，一条指令完成。

## 讲解话术

> "技术管理者关心什么？不是'能不能写一行代码'，而是'一个 feature 从需求到上线要多久'。
>
> 这个公会战需求，骨架已经搭好但核心逻辑是空的。CodeM 做了什么？
> 它读懂了已有的 3 个 501 端点和它们的 hint，然后**跨 3 个包**补完了：
> 后端 service + 路由 + 共享类型 + 前端页面。
>
> 传统排期：后端 2 天写 service + API，前端 1 天接页面，联调 0.5 天。
> 现在一句话。这就是**可量化 ROI**——管理者要的就是这个。"

## 录屏建议

1. 先 curl 展示 501，强调"半成品"
2. 给指令，展示 CodeM 跨包补全过程
3. typecheck 通过
4. curl 验证 3 个端点返回真实数据
5. （可选）展示前端对阵表页面
