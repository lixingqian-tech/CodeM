# 4-A 排行榜 Legacy 重构（核心可跑 · 演示指南）

> **受众**：产品 / 混合
> **场景类型**：核心可跑（拆分 + 缓存 + 修 N+1 + 补测试）
> **预计时长**：12-15 分钟
> **分支**：`demo/refactor-legacy-ranking`

## 场景背景

项目的排行榜模块经过多次迭代，变成了一个 **567 行的 God Service**——
排行榜、仪表盘统计、收入趋势、稀有度分布、玩家画像、公会统计、CSV 导出、通知队列、定时任务、脏数据清理……
全部塞在 `ranking.service.ts` 一个文件里，28 个 export 函数。

已知问题：
1. **N+1 查询**：`getRankingWithDetails` 对每个玩家逐个查 guild / character / battle
2. **无缓存**：每次请求全量查库（main 版本至少有 1 分钟 TTL）
3. **单文件 5+ 职责**：业务逻辑 / IO 副作用 / 定时任务 混在一起
4. **重复代码**：`getRankingByPower` / `getRankingBySSR` 与 `getRanking` 逻辑重复
5. **副作用混入**：CSV 导出 / 通知队列 不该在排行榜服务里
6. **无测试**

演示者对 CodeM 说一句话，让它完成：拆分文件 → 修 N+1 → 加缓存 → 补测试。

## 预埋点说明

`demo/refactor-legacy-ranking` 分支的 `packages/server/src/services/ranking.service.ts`：
- 567 行，28 个 export
- `getRankingWithDetails`（第 40-90 行）：循环内 4 次 `findUnique` / `count`（guild / charCount / battleCount / winCount）
- 无 `Map` 缓存
- `exportRankingCsv` / `enqueueNotification` / `snapshotRankings` / `cleanOrphanCharacters` 等副作用函数混入

## 演示步骤

### Step 0：切换分支 + 初始化

```bash
git checkout demo/refactor-legacy-ranking
pnpm install
pnpm db:setup && pnpm seed
```

### Step 1：展示 legacy 现状

```bash
wc -l packages/server/src/services/ranking.service.ts
# 567 行

grep -c "^export" packages/server/src/services/ranking.service.ts
# 28 个 export
```

强调："一个文件，567 行，28 个函数，6 种职责。这是典型的 God Service。"

### Step 2：给 CodeM 指令

```
ranking.service.ts 是一个 567 行的 God Service，需要重构：
1. 拆分：排行榜 / 仪表盘统计 / 导出 / 通知 各自独立 service 文件
2. 修 N+1：getRankingWithDetails 里循环查 guild/character/battle 改成 include 或批量查询
3. 加缓存：排行榜结果加 1 分钟 TTL 缓存（参考 main 分支的做法）
4. 去重复：getRankingByPower / getRankingBySSR 合并进 getRanking
5. 补测试：给排行榜核心逻辑写单测
改完确保 typecheck 和测试通过。
```

### Step 3：CodeM 重构

CodeM 会：
1. **拆分文件**：
   - `ranking.service.ts` — 只留排行榜逻辑（+ 缓存）
   - `dashboard.service.ts` — 仪表盘统计 / 收入趋势 / 稀有度分布
   - `export.service.ts` — CSV 导出
   - `notify.service.ts` — 通知队列
2. **修 N+1**：用 `include: { guild: true }` + `groupBy` 替代循环内查询
3. **加缓存**：`Map<string, { data; updatedAt }>` + 60s TTL
4. **合并重复**：`getRankingByPower` / `getRankingBySSR` 合并
5. **补测试**：`tests/ranking.test.ts`

### Step 4：验证

```bash
pnpm --filter @codem/server typecheck
pnpm --filter @codem/server test

# 验证 N+1 修复：查排行榜时 SQL 查询数应从 O(N) 降到 O(1)
curl -s http://localhost:3001/api/ranking/level | jq '.entries | length'
```

## 预期输出

| 改动 | 文件 |
|------|------|
| 重构排行榜 | `src/services/ranking.service.ts`（567→~120 行） |
| 新增仪表盘 | `src/services/dashboard.service.ts`（~80 行） |
| 新增导出 | `src/services/export.service.ts`（~40 行） |
| 新增通知 | `src/services/notify.service.ts`（~30 行） |
| 修 N+1 | `include: { guild: true }` + `groupBy` |
| 加缓存 | `Map` + TTL |
| 补测试 | `tests/ranking.test.ts`（~5 用例） |
| 更新路由 | `ranking.routes.ts` / `admin.routes.ts` 引用新 service |

## 讲解话术

> "这是最考验'工程素养'的场景。不是写新功能，是**重构 legacy**——
> 把 567 行的 God Service 拆开、修 N+1、加缓存、补测试，还不能改坏行为。
>
> CodeM 做了五件事，而且**顺序对了**：
> 先**拆分**（理清职责边界）→ 再**修 N+1**（性能）→ 再**加缓存**（性能）→
> 再**去重复**（可维护性）→ 最后**补测试**（保护成果）。
>
> 这个顺序很重要：先拆后改，否则你改的是一坨纠缠在一起的代码，越改越乱。
> CodeM 自己想明白的这个顺序，不是我教的。
>
> 产品经理看这个场景会想：'原来重构也能一句话？' 对，只要指令把**目标和约束**说清楚，
> CodeM 能完成完整的工程重构，不只是'帮我改一行'。"

## 录屏建议

1. 先 `wc -l` + `grep -c export` 展示 legacy 规模（数字冲击力）
2. 展示 N+1 代码片段（循环内 findUnique）
3. 给指令，展示 CodeM 拆分 + 修复过程
4. 改完再 `wc -l` 各文件，展示"567 行拆成 4 个文件"
5. typecheck + test 全绿
6. 收尾："重构不是重写，是让代码**各归其位**"
