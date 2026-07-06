# 2-B Admin 数据可视化仪表盘（核心可跑 · 演示指南）

> **受众**：技术管理者 / 决策者
> **场景类型**：核心可跑（一句话生成图表 wow moment）
> **预计时长**：6-8 分钟
> **分支**：`demo/feature-admin-dashboard`

## 场景背景

项目的 Admin 页面当前只有**原始数据表格**——一堆数字堆在表里，没有任何图表。
后端 3 个聚合 API（收入趋势 / 稀有度分布 / 玩家分页）已就绪但前端未消费。

技术管理者对 CodeM 说："把这些数据做成可视化仪表盘。" 一句话，生成完整的图表 Dashboard。

这个场景的 wow 点：**一句话从"表格"到"仪表盘"**，而且图表类型由 CodeM 根据数据特征自动选择。

## 预埋点说明

`demo/feature-admin-dashboard` 分支的 `packages/web/src/pages/AdminPage.tsx`：
- 只有 `<table>` + `<pre>{rawJson}</pre>`，没有任何 recharts 组件
- 底部用注释列出 3 个"已就绪但未消费"的 API：
  - `GET /api/admin/revenue-trend?days=7` — 收入趋势（折线图）
  - `GET /api/admin/rarity-distribution` — 稀有度分布（饼图）
  - `GET /api/admin/players?page=1&pageSize=20` — 玩家分页（表格，已用但无图表）
- `recharts` 已在 `package.json` 依赖中（装了但没用）

## 演示步骤

### Step 0：切换分支 + 初始化

```bash
git checkout demo/feature-admin-dashboard
pnpm install
pnpm db:setup && pnpm seed
pnpm dev
```

### Step 1：展示"原始表格"现状

打开 `http://localhost:5173/admin`，展示：
- 一堆数字的表格（totalPlayers / totalRevenue / ...）
- 一坨 raw JSON
- 底部"💡 可用但未消费的 API"提示框

强调："数据都在，但看不出趋势、看不出分布。"

### Step 2：给 CodeM 指令

```
把 Admin 页面改成可视化仪表盘。
后端已有 3 个 API：revenue-trend（收入趋势）、rarity-distribution（稀有度分布）、players（分页）。
用 recharts 生成图表，收入用折线图、稀有度用饼图和柱状图，
顶部用统计卡片展示关键指标。改完确保能跑。
```

### Step 3：CodeM 生成仪表盘

CodeM 会修改 `AdminPage.tsx`：
1. 顶部 6 个统计卡片（grid 布局）
2. 收入趋势折线图（LineChart，双 Y 轴：revenue + diamonds）
3. 稀有度分布饼图（PieChart，SSR/SR/R/N 四色）
4. 稀有度数量柱状图（BarChart）
5. 玩家管理表格（保留，加分页）
6. 调用 `api.getRevenueTrend(days)` / `api.getRarityDist()` 消费之前未用的 API

### Step 4：验证

刷新 `http://localhost:5173/admin`，展示：
- 统计卡片
- 折线图（有数据曲线）
- 饼图（SSR/SR/R/N 占比）
- 柱状图
- 可切换 7/14/30 天趋势

## 预期输出

| 改动 | 文件 |
|------|------|
| 重写页面 | `web/src/pages/AdminPage.tsx`（从 ~100 行表格 → ~200 行仪表盘） |
| 消费 API | 调用 `getRevenueTrend` + `getRarityDist`（之前未用） |

一个文件，一句话，从表格变仪表盘。

## 讲解话术

> "看这个 Admin 页面——一堆数字，你能看出什么？什么都看不出。
> 管理者要的是**一眼看到趋势和分布**，不是 raw JSON。
>
> 我说一句话。CodeM 做了什么？它**自己判断了图表类型**：
> 收入趋势是时间序列数据 → 折线图；
> 稀有度分布是占比 → 饼图；
> 稀有度数量是对比 → 柱状图；
> 关键指标 → 统计卡片。
> 它还**发现了我没提的 API**——rarity-distribution 我指令里提了，
> 但它主动同时画了饼图和柱状图两个维度。
>
> 一句话，从'看不了'到'能决策'。这是技术管理者最需要的 wow moment。"

## 录屏建议

1. 先展示"原始表格"页面的朴素感（raw JSON 冲击力强）
2. 给指令，强调"一句话"
3. 刷新页面，展示图表逐个渲染出来（饼图 + 折线图的视觉冲击）
4. 点击 7/14/30 天切换，展示交互
5. 收尾："从表格到仪表盘，一句话，一个文件"
