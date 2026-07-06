# 1-B 战斗伤害公式修复（剧本）

> **受众**：开发者 / 工程师
> **场景类型**：剧本（跨文件追踪 + 根因定位）
> **预计时长**：8-12 分钟

## 场景背景

玩家社区反馈：竞技场战斗中，暴击伤害异常——暴击时打出的伤害**反而比普通攻击低**。
QA 复现确认：高暴击率角色（如艾莉娅，critRate 0.25）暴击时伤害约 320，而普通攻击约 320×0.5=160……
等等，实际表现是暴击伤害 < 普通攻击。怀疑伤害公式里暴击系数写反了。

这个 bug 跨越 3 个文件：
1. `battle.service.ts` — 伤害计算函数
2. `character` 表 / seed 数据 — 暴击倍率字段
3. 前端 `BattlePage.tsx` — 暴击展示逻辑

## 预埋点说明

本剧本不需要单独分支。演示前，在 `main` 分支上手动引入以下 bug（或让 CodeM 演示"假设有人改坏了"）：

**bug 引入方式**（演示前执行）：

```diff
# packages/server/src/services/battle.service.ts
# computeDamage 函数中，暴击倍率被写反
- const damage = isCrit ? baseDamage * critDamage : baseDamage;
+ const damage = isCrit ? baseDamage / critDamage : baseDamage * critDamage;
```

这样暴击时伤害 = baseDamage / critDamage（例如 320 / 2.0 = 160），反而比普通攻击（baseDamage = 320）低。

## 演示指令

```
玩家反馈竞技场暴击伤害异常，暴击时伤害反而比普通攻击低。
请定位根因并修复。涉及伤害公式的文件可能有 3 处。
```

## 预期执行过程

### 1. CodeM 读取战斗代码

CodeM 会先读 `battle.service.ts`，定位到 `computeDamage` 函数：

```typescript
function computeDamage(attack: number, defense: number, isCrit: boolean, critDamage: number): number {
  const baseDamage = Math.max(1, attack - defense * 0.5);
  const damage = isCrit ? baseDamage / critDamage : baseDamage * critDamage;  // ← BUG
  return Math.round(damage);
}
```

### 2. 跨文件追踪

CodeM 追踪 `critDamage` 的来源：
- `Character` 模型 → `critDamage` 字段
- `seed.ts` → `baseCritDmg` 设为 2.0（SSR）、1.8（SR）等（倍率，>1）
- 前端 `BattlePage.tsx` → 日志展示 `l.damage`，无额外计算

### 3. 根因定位

`critDamage` 是**倍率**（2.0 表示暴击造成 200% 伤害），但公式写成 `baseDamage / critDamage`，
导致暴击伤害被**除以**倍率而非**乘以**倍率。

### 4. 修复

```diff
- const damage = isCrit ? baseDamage / critDamage : baseDamage * critDamage;
+ const damage = isCrit ? baseDamage * critDamage : baseDamage;
```

## 预期输出

- 修改 `packages/server/src/services/battle.service.ts` 1 行
- 修复后：SSR 暴击伤害 = 320 × 2.0 = 640（正确），普通攻击 = 320（正确）
- 可选：补充单元测试验证 `computeDamage` 在暴击/非暴击下的值

## 讲解话术

> "这是一个经典的'符号写反'bug。暴击倍率 2.0 本该让伤害翻倍，但除号让伤害减半。
> 难点不在修复本身——一行代码的事——而在于**跨文件追踪**：
> 你得先确认 critDamage 字段语义（是倍率还是百分比？），
> 再看 seed 数据里的值（2.0 还是 0.2？），
> 最后才能判断公式该用乘还是除。
>
> CodeM 一次性读了 3 个文件，把字段定义、种子数据、使用方串起来，
> 30 秒定位根因，而不是让人在 3 个文件间来回跳。"

## 录屏建议

1. 先展示 bug 现象：在 BattlePage 打一场，日志里暴击伤害 < 普通攻击
2. 给出指令，展示 CodeM 跨文件追踪过程
3. 展示修复 diff（1 行）
4. 再打一场，暴击伤害恢复正常
