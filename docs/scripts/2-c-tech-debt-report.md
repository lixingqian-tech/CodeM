# 2-C 技术债评估报告（剧本）

> **受众**：技术管理者 / 决策者
> **场景类型**：剧本（全库扫描 + 量化工时）
> **预计时长**：8-10 分钟

## 场景背景

CTO 下周一要向管理层汇报技术债现状。需要一份**可量化**的报告：
- 当前代码库有多少技术债？
- 哪些模块最严重？
- 量化：预计需要多少人天清理？
- 优先级排序

这个任务的关键不是"改代码"，而是"**评估 + 量化 + 出报告**"。

## 预埋点说明

本剧本在 `demo/refactor-legacy-ranking` 分支上演示效果最佳——该分支有 567 行 God service、
N+1 查询、无缓存、重复代码、副作用混入等典型技术债。

演示前：
```bash
git checkout demo/refactor-legacy-ranking
```

## 演示指令

```
扫描整个代码库，出一份技术债评估报告。
要求：
1. 列出所有技术债项（按模块）
2. 每项标注严重程度（高/中/低）和预估工时
3. 给出优先级排序和总工时汇总
4. 输出为 markdown 表格
```

## 预期执行过程

### 1. CodeM 全库扫描

CodeM 会遍历 `packages/server/src` 和 `packages/web/src`，结合静态特征识别技术债：
- 超长文件（>300 行）
- God class / God service（单文件多职责）
- N+1 查询模式（循环内 `findUnique` / `count`）
- 无缓存的重复全量查询
- `any` 类型滥用
- 重复代码块
- 副作用混入（IO/通知/导出 混在业务 service 里）
- 缺失的测试覆盖

### 2. 逐项量化

CodeM 对每个发现的技术债项给出：
- 文件 + 行号
- 问题描述
- 严重程度
- 预估工时（人天）

### 3. 汇总排序

## 预期输出

```markdown
# 技术债评估报告

## 汇总

| 严重程度 | 项数 | 预估工时（人天） |
|----------|------|------------------|
| 高       | 4    | 8                |
| 中       | 6    | 6                |
| 低       | 5    | 3                |
| **合计** | **15** | **17**         |

## 明细（按优先级排序）

| # | 模块 | 文件 | 问题 | 严重度 | 工时 |
|---|------|------|------|--------|------|
| 1 | server | ranking.service.ts | 567 行 God service，28 个 export，6+ 职责混在一起 | 高 | 2.0 |
| 2 | server | ranking.service.ts:55-80 | getRankingWithDetails N+1 查询：循环内逐个查 guild/character/battle | 高 | 1.0 |
| 3 | server | ranking.service.ts | 无缓存层，每次排行榜请求全量查库 | 高 | 0.5 |
| 4 | server | ranking.service.ts | 重复代码：getRankingByPower/getRankingBySSR 与 getRanking 逻辑重复 | 中 | 0.5 |
| 5 | server | ranking.service.ts:380+ | 副作用混入：CSV 导出/通知队列/定时任务塞在排行榜服务里 | 高 | 1.5 |
| 6 | server | ranking.service.ts:420+ | 通知功能未实现（drainNotifications 只 console.log） | 中 | 1.0 |
| 7 | server | battle.service.ts | computeDamage 无单元测试 | 中 | 0.5 |
| 8 | server | gacha.service.ts | 抽卡无保底逻辑（pityThreshold 字段存在但未使用） | 中 | 1.0 |
| 9 | web | AdminPage.tsx | 缺少加载状态骨架屏，直接显示 "加载中…" | 低 | 0.5 |
| 10 | web | api.ts | 全部用 any，无类型安全 | 中 | 1.0 |
| 11 | server | 多路由 | 无输入校验（zod 已装但未使用） | 中 | 1.0 |
| 12 | server | app.ts | 无限流/无请求体大小限制 | 低 | 0.5 |
| 13 | server | prisma/seed.ts | 硬编码种子数据，无工厂模式 | 低 | 0.5 |
| 14 | 全局 | tsconfig | server 启用 declaration 但实际不发布，多余 | 低 | 0.2 |
| 15 | 全局 | 无 CI 配置 | 缺少 CI/CD pipeline | 低 | 0.8 |

## 建议执行顺序

1. **第一周**（高优 5.5 天）：拆分 God service + 修 N+1 + 加缓存
2. **第二周**（中优 5.5 天）：补测试 + 输入校验 + 类型安全
3. **第三周**（低优 3 天）：CI/CD + 骨架屏 + 清理
```

## 讲解话术

> "技术管理者最怕听到工程师说'技术债很多'——多少？多严重？值不值得花时间清？
> 这份报告回答了三个问题：**有什么**、**多少**、**先做什么**。
>
> CodeM 做这件事的价值在于：它不是凭印象说'这块代码烂'，
> 而是**逐文件逐行扫**，给出**文件名 + 行号 + 具体问题 + 工时估算**。
> 你拿这份报告去找 CTO，他能直接拍板排期。"

## 录屏建议

1. 切到 `demo/refactor-legacy-ranking` 分支
2. 给出指令，展示 CodeM 扫描过程（grep / read_file 各模块）
3. 展示生成的报告（表格 + 优先级）
4. 强调"量化"和"可决策"——这是给管理者的，不是给开发者的
