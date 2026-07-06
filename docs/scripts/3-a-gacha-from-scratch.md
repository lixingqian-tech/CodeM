# 3-A 从零生成完整抽卡系统（核心可跑 · 演示脚本）

> **受众**：开发者社群 / 会议
> **场景类型**：核心可跑（单指令端到端实现含动画）
> **预计时长**：10-15 分钟
> **分支**：`main`（在干净基线上演示"从零生成"）

## 场景背景

这是**开发者社群/会议的压轴 wow moment**：在一个已有的游戏后端项目里，
当前**还没有抽卡功能**——没有卡池模型、没有抽卡 API、没有前端页面。
演示者对 CodeM 说一句话，让它**端到端**生成：

- Prisma 模型（GachaPool / GachaLog）
- 抽卡 service（概率计算 + 扣费 + 保底）
- REST API 路由（抽卡 / 查卡池 / 查历史）
- 前端页面（卡池选择 + 抽卡动画 + 结果展示）

全程一条指令，跨 4 个目录（prisma / services / routes / pages），自动跑通。

## 预埋点说明

本场景的演示方式有两种：

### 方式 A：在 `main` 分支上演示（推荐，最真实）

`main` 分支**已有**抽卡功能。演示前先临时移除抽卡相关文件，
制造"从零"的起点：

```bash
# 演示前备份并移除抽卡相关代码
git stash  # 或单独备份
rm packages/server/src/services/gacha.service.ts
rm packages/server/src/routes/gacha.routes.ts
# 从 schema.prisma 删除 GachaPool / GachaLog 模型
# 从 app.ts 删除 gacha 路由注册
# 从 web 删除 GachaPage.tsx
```

然后给 CodeM 指令，让它"从零生成"。**对比 git stash 的原版**，展示生成质量。

### 方式 B：开一个空白分支演示

```bash
git checkout main
git checkout -b demo/gacha-from-scratch
# 手动删除抽卡相关文件后 commit
```

## 演示指令

```
给这个游戏项目加上完整的抽卡系统。要求：
1. Prisma 模型：卡池(GachaPool) + 抽卡记录(GachaLog)
2. 后端 service：概率计算(SSR 3%/SR 10%/R 27%/N 60%)、钻石扣费、事务保护防并发
3. REST API：查卡池、抽卡(单抽/十连)、查抽卡历史
4. 前端页面：卡池选择、抽卡按钮、抽卡结果动画展示、稀有度颜色区分
5. 抽卡结果要写 GachaLog，重复角色标记 isNew
改完确保能跑。
```

## 预期执行过程

### 1. CodeM 读取现有项目结构

CodeM 先扫描 monorepo 结构，理解：
- `packages/server/prisma/schema.prisma` — 数据模型
- `packages/server/src/services/` — 业务逻辑
- `packages/server/src/routes/` — API 路由
- `packages/server/src/app.ts` — 路由注册
- `packages/web/src/pages/` — 前端页面
- `packages/shared/src/index.ts` — 共享类型

### 2. 修改 schema.prisma（新增 2 个模型）

```prisma
model GachaPool {
  id          String   @id @default(cuid())
  name        String
  costPerDraw Int      @default(120)
  currency    String   @default("diamond")
  rateN       Float    @default(0.60)
  rateR       Float    @default(0.27)
  rateSR      Float    @default(0.10)
  rateSSR     Float    @default(0.03)
  pityThreshold Int    @default(90)
  bannerEndsAt DateTime
  createdAt   DateTime @default(now())
  logs GachaLog[]
}

model GachaLog {
  id        String   @id @default(cuid())
  playerId  String
  poolId    String
  characterName String
  rarity    String
  isNew     Boolean  @default(true)
  pityCounter Int    @default(0)
  createdAt DateTime @default(now())
  player Player    @relation(fields: [playerId], references: [id], onDelete: Cascade)
  pool   GachaPool @relation(fields: [poolId], references: [id])
  @@index([playerId])
}
```

### 3. 创建 gacha.service.ts

核心逻辑：事务保护 + 概率滚动 + 模板抽取 + isNew 判断 + log 记录。

### 4. 创建 gacha.routes.ts

3 个端点：`GET /pools`、`POST /draw`、`GET /logs/:playerId`。

### 5. 注册路由到 app.ts

### 6. 创建前端 GachaPage.tsx

卡池选择下拉 + 概率展示 + 单抽/十连按钮 + 结果卡片动画。

### 7. 添加导航链接到 App.tsx

### 8. 运行验证

```bash
npx prisma db push  # 同步表结构
npx tsx prisma/seed.ts  # 如果需要种卡池数据
pnpm dev  # 启动
```

## 预期输出

| 改动 | 文件 |
|------|------|
| 新增模型 | `prisma/schema.prisma`（+2 model） |
| 新增 service | `src/services/gacha.service.ts`（~80 行） |
| 新增路由 | `src/routes/gacha.routes.ts`（~40 行） |
| 修改注册 | `src/app.ts`（+2 行 import + use） |
| 新增前端页面 | `web/src/pages/GachaPage.tsx`（~120 行） |
| 修改导航 | `web/src/App.tsx`（+1 行 NavLink + Route） |
| 新增共享类型 | `shared/src/index.ts`（+GachaPool/GachaResult 类型） |

总计 **7 个文件**，跨 **4 个目录**（prisma / services / routes / pages），一条指令完成。

## 讲解话术

> "看好了，我只说一句话。
>
> [念指令]
>
> CodeM 做了什么？它先**读懂了整个项目结构**——知道 schema 在哪、service 在哪、
> 路由怎么注册、前端页面怎么组织。然后它**一口气改了 7 个文件**：
> 数据模型、业务逻辑、API、前端页面、类型定义、路由注册、导航链接。
>
> 最关键的是——它改完**自己跑了 db push 和 dev**，确认能跑起来。
> 不是甩给你一堆代码说'你自己试试'，而是**端到端交付一个能用的功能**。
>
> 这就是从零到一。传统做法：后端建表 → 写 service → 写 API → 联调 →
> 前端建页面 → 接 API → 调样式，少说半天。现在一句话。"

## 录屏建议

1. **开场**：展示当前项目，强调"还没有抽卡功能"（打开 web 看侧边栏没有"抽卡"）
2. **给指令**：一字一句念出来，展示就一条指令
3. **观察 CodeM 工作**：展示它逐个创建文件的过程（这是 wow 点——跨 4 个目录 7 个文件）
4. **验证**：CodeM 自动跑 `db push` + `dev`，展示抽卡页面出现
5. **操作演示**：在页面上单抽一次、十连一次，展示动画和稀有度颜色
6. **收尾**："7 个文件，4 个目录，一句话。这就是端到端。"

## 与 3-B 的衔接

> "刚生成的抽卡系统，观众问：那如果抽不到 SSR 怎么办？
> 我们来看看保底逻辑……"→ 衔接到 3-B 场景（保底 off-by-one 调试）。

形成"生成 → 调试"的完整故事线，展示 CodeM 既能**从零构建**，也能**深度调试**。
