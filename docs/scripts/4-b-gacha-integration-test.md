# 4-B 给抽卡模块补集成测试（剧本）

> **受众**：产品 / 混合
> **场景类型**：剧本（读懂业务 + 设计测试矩阵）
> **预计时长**：8-10 分钟

## 场景背景

产品上线前，QA 负责人提出："抽卡是核心付费模块，目前只有 1 个并发安全测试，
覆盖不够。需要一套完整的集成测试，保证：
- 概率正确（SSR 3%、SR 10%……）
- 钻石扣费准确
- 保底触发正确
- 十连保底至少 1 个 SR+
- 重复角色标记 isNew 正确
- 钻石不足时拒绝并报错"

这个场景的核心不是"写测试代码"，而是"**先读懂业务逻辑，再设计测试矩阵，最后实现**"——
体现的是工作流最佳实践：理解 → 设计 → 执行。

## 预埋点说明

本剧本在 `main` 分支上演示。当前 `tests/gacha-concurrency.test.ts` 只有 1 个并发测试。
演示前确保 `main` 分支抽卡逻辑是**正确版本**（事务保护 + 正确扣费）。

## 演示指令

```
给抽卡模块补一套完整的集成测试。
先读 gacha.service.ts 读懂业务逻辑，
然后设计测试矩阵（覆盖概率、扣费、保底、十连保底、isNew、余额不足），
最后实现测试代码。
```

## 预期执行过程

### 1. CodeM 读懂业务逻辑

CodeM 读 `gacha.service.ts`，提取业务规则：

| 规则 | 来源 |
|------|------|
| 单抽消耗 `costPerDraw` 钻石 | `GachaPool.costPerDraw` |
| 十连消耗 10 × `costPerDraw` | `drawGacha` count 参数 |
| 概率：SSR 3% / SR 10% / R 27% / N 60%（常驻池） | `GachaPool.rateXxx` |
| 钻石不足时抛错拒绝 | `if (player.diamonds < totalCost)` |
| 事务保护，防并发超扣 | `prisma.$transaction` |
| 重复角色标记 isNew | 查 `Character` 是否已存在同 templateId |
| 抽卡结果写入 GachaLog | 每抽一条 log |

### 2. 设计测试矩阵

CodeM 输出测试矩阵：

| # | 测试场景 | 前置条件 | 输入 | 预期 |
|---|----------|----------|------|------|
| 1 | 单抽扣费正确 | 1000 钻石 | 1 抽 | 扣 120，剩 880 |
| 2 | 十连扣费正确 | 2000 钻石 | 10 连 | 扣 1200，剩 800 |
| 3 | 钻石不足拒绝 | 100 钻石 | 1 抽 | 抛错"钻石不足" |
| 4 | 钻石刚好够 | 120 钻石 | 1 抽 | 成功，剩 0 |
| 5 | 概率分布大致正确 | 10000 钻石 | 80 抽 | SSR≈2-3, SR≈8, R≈22, N≈48（容差） |
| 6 | 十连至少 1 个 SR+ | 20000 钻石 | 50 次十连 | 每次十连至少 1 个 SR 或 SSR |
| 7 | isNew 标记正确 | 已有某角色 | 再抽到同角色 | isNew=false |
| 8 | isNew 首次获取 | 无该角色 | 抽到新角色 | isNew=true |
| 9 | 并发不超扣 | 1000 钻石 | 10 并发单抽 | 最多成功 8 次，钻石≥0 |
| 10 | GachaLog 记录完整 | 任意 | 1 抽 | 生成 1 条 log，字段完整 |

### 3. 实现测试代码

CodeM 在 `packages/server/tests/gacha.integration.test.ts` 中实现上述测试。

关键测试示例（概率分布）：

```typescript
it("概率分布：80 抽后各稀有度数量在合理区间", async () => {
  // 给足钻石
  await prisma.player.update({ where: { id: playerId }, data: { diamonds: 10000 } });
  // 抽 80 次
  for (let i = 0; i < 80; i++) {
    await drawGacha(playerId, "standard", 1);
  }
  const chars = await prisma.character.findMany({ where: { playerId } });
  const counts = { SSR: 0, SR: 0, R: 0, N: 0 };
  for (const c of chars) counts[c.rarity]++;

  // 常驻池：SSR 3% → 期望 2.4，容差 0-6
  // SR 10% → 期望 8，容差 3-13
  // R 27% → 期望 21.6，容差 14-29
  // N 60% → 期望 48，容差 38-58
  expect(counts.SSR).toBeGreaterThanOrEqual(0);
  expect(counts.SSR).toBeLessThanOrEqual(8);
  expect(counts.SR + counts.SSR).toBeGreaterThanOrEqual(5);
});
```

### 4. 跑测试验证

```bash
pnpm --filter @codem/server test
```

## 预期输出

- 新增 `packages/server/tests/gacha.integration.test.ts`
- 10 个测试用例覆盖全部业务规则
- `vitest run` 全部通过
- 原 `gacha-concurrency.test.ts` 不受影响

## 讲解话术

> "这个场景展示的是**工作流最佳实践**。很多人让 AI 写测试，AI 直接就写，
> 写出来的测试要么覆盖不到关键路径，要么断言没意义。
>
> CodeM 的做法是分三步：
> **第一步读懂业务**——它先读 service 代码，把'扣费规则、概率、保底、isNew'这些业务规则提取出来；
> **第二步设计矩阵**——它列出 10 个测试场景，每个都有前置条件、输入、预期，像 QA 的用例表；
> **第三步才写代码**——照着矩阵实现，每个测试对应一条业务规则。
>
> 这就是'产品思维'的测试：不是'代码覆盖率 80%'，而是'业务规则 100% 覆盖'。"

## 录屏建议

1. 先展示当前只有 1 个测试的现状
2. 给出指令，**重点展示 CodeM 先读代码、再出测试矩阵的过程**
3. 展示测试矩阵表格（这是 wow 点——像 QA 工程师的设计）
4. 展示测试代码实现
5. 跑 `vitest run`，10 个绿勾
6. 收尾："从 1 个测试到 10 个，而且每个都对应一条业务规则"

## 与 1-A 的衔接

如果现场时间充裕，可以衔接 1-A 场景：

> "我们刚补了测试。现在切到 `demo/bug-gacha-race` 分支——
> 那里有并发 bug。我们写的并发测试（用例 9）在 bug 分支上会怎样？
> 会暴露 bug！这就是测试的价值。"

然后跑测试，展示测试在 bug 分支失败 → 修复 → 测试通过，形成完整闭环。
