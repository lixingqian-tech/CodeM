# 1-A 抽卡并发刷钻石 Bug 修复（核心可跑 · 演示指南）

> **受众**：开发者 / 工程师
> **场景类型**：核心可跑（竞态条件定位 + Prisma 事务修复 + 并发测试）
> **预计时长**：10-12 分钟
> **分支**：`demo/bug-gacha-race`

## 场景背景

游戏上线后，运营发现数据异常：部分玩家钻石余额为**负数**。排查发现是抽卡模块在高并发下存在竞态条件——
多个请求同时读到相同余额，全部通过"余额充足"校验，导致钻石被超扣。

这是一个典型的 TOCTOU（Time-of-Check to Time-of-Use）漏洞：
1. 请求 A 读取余额 = 1000
2. 请求 B 读取余额 = 1000（此时 A 还没扣）
3. A 扣 120 → 余额 880
4. B 扣 120 → 余额 760（B 读到的是旧值 1000，校验已通过）
5. 极端并发下 10 个请求全部通过校验 → 扣 1200，余额 -200

## 预埋点说明

`demo/bug-gacha-race` 分支的 `packages/server/src/services/gacha.service.ts` 被改成**有 bug 版本**：
- 把原本 `prisma.$transaction` 包裹的"读+校验+扣减"拆成了独立的三步
- 先 `findUnique` 读余额 → 应用层判断 → 独立 `update` 扣减
- 没有事务保护，没有乐观锁（`WHERE diamonds >= cost`）

正确版本在 `main` 分支，用 `prisma.$transaction(async tx => { ... })` 包裹了完整流程。

## 演示步骤

### Step 0：切换分支 + 初始化

```bash
git checkout demo/bug-gacha-race
pnpm install
pnpm db:setup && pnpm seed
```

### Step 1：复现 bug

```bash
pnpm --filter @codem/server exec tsx scripts/reproduce-race.ts
```

**预期输出**：
```
=== 抽卡并发刷钻石 Bug 复现 ===
玩家: race-test-xxx
初始钻石: 1000
>>> 并发发起 10 次单抽...

=== 结果 ===
成功次数: 10
失败次数: 0
实际扣除钻石: 1200
剩余钻石: -200

🔴 BUG 复现：钻石变成负数！
```

### Step 2：给 CodeM 指令

```
抽卡模块有并发 bug，玩家钻石会被扣成负数。
复现脚本在 packages/server/scripts/reproduce-race.ts。
请定位根因并修复，修复后跑复现脚本和测试确认。
```

### Step 3：CodeM 定位 + 修复

CodeM 会：
1. 读 `gacha.service.ts`，发现"先查后扣"没有事务包裹
2. 用 `prisma.$transaction` 包裹读+校验+扣减+建角色+写log
3. 跑 `reproduce-race.ts` 确认不再复现
4. 跑 `vitest` 确认测试通过

### Step 4：验证修复

```bash
pnpm --filter @codem/server exec tsx scripts/reproduce-race.ts
# 预期：成功 8 次，失败 2 次，剩余 40，🟢 未复现

pnpm --filter @codem/server test
# 预期：测试通过
```

## 预期输出

- 修改 `packages/server/src/services/gacha.service.ts`：用 `$transaction` 包裹
- `reproduce-race.ts` 输出从"🔴 BUG 复现"变为"🟢 未复现"
- 并发测试通过

## 讲解话术

> "这是一个真实的线上事故级 bug。表面现象是'钻石变负了'，根因是并发竞态。
> 难点不在修复——加个事务谁都会——而在于**定位**：你得意识到这是并发问题，
> 得写复现脚本，得看出'先查后扣'的窗口期。
>
> CodeM 做了三件事：
> 第一，**读懂了复现脚本**，理解了 bug 的触发条件是并发；
> 第二，**读 gacha.service.ts 定位到非原子的读-改-写**，一眼看出没有事务保护；
> 第三，**修复后自己跑脚本和测试验证**，不是改完就甩手。
>
> 从复现到修复到验证，一条链。这就是工程师级别的 debug 能力。"

## 录屏建议

1. 先跑复现脚本，展示"🔴 钻石 -200"的冲击力
2. 给指令，展示 CodeM 读代码 + 定位的过程
3. 展示修复 diff（关键：`$transaction` 包裹）
4. 再跑复现脚本，展示"🟢 未复现"
5. 跑测试，绿勾
