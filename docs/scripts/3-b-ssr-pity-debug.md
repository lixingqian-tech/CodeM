# 3-B 调试"抽不到 SSR"（剧本）

> **受众**：开发者社群 / 会议
> **场景类型**：剧本（保底 off-by-one 定位）
> **预计时长**：6-8 分钟

## 场景背景

这是一个**社群/会议 wow moment** 场景。演示者在直播/会议上展示项目，
观众弹幕刷屏："抽了 90 发了为什么还没出 SSR？！说好的保底呢？！"

演示者当场对 CodeM 说："帮我查一下，为什么抽不到 SSR。"

这个场景的核心 wow 点：**CodeM 像一个资深工程师一样，自己读代码、自己定位、自己解释**，
而不是让演示者去翻文件。

## 预埋点说明

本剧本需要手动在 `main` 分支引入一个**保底逻辑 off-by-one bug**。

**bug 引入方式**（演示前执行）：

修改 `packages/server/src/services/gacha.service.ts`，加入保底逻辑但写错边界：

```typescript
// 在 drawGacha 函数的抽卡循环内，加入保底判断：
// ❌ off-by-one: 应该是 pity >= pityThreshold，写成 pity > pityThreshold
// 导致第 90 抽（pity=89→90）时，89 > 90 为 false，跳过保底，要第 91 抽才触发
const playerLogs = await tx.gachaLog.count({ where: { playerId, poolId } });
const pity = playerLogs % pool.pityThreshold;
if (pity > pool.pityThreshold - 1) {
  // 强制出 SSR
  rarity = "SSR";
} else {
  rarity = rollRarity(...);
}
```

问题：`playerLogs % pityThreshold` 的范围是 `0 ~ pityThreshold-1`，
而判断条件 `pity > pityThreshold - 1` 即 `pity > 89`，但 pity 最大就是 89，永远为 false。
保底永远不触发。

## 演示指令

```
玩家反馈"抽了 90 发还没出 SSR，保底没生效"。
帮我定位问题。先看抽卡代码里的保底逻辑。
```

## 预期执行过程

### 1. CodeM 读取抽卡代码

CodeM 读 `gacha.service.ts`，定位到保底判断逻辑。

### 2. 分析 off-by-one

CodeM 指出：
- `pityThreshold = 90`（常驻池）或 `80`（限定池）
- `pity = playerLogs % pityThreshold` → 范围 `0 ~ 89`
- 判断 `pity > pool.pityThreshold - 1` → `pity > 89` → **永远为 false**
- 保底分支永远不执行

### 3. 给出修复

```diff
- if (pity > pool.pityThreshold - 1) {
+ if (pity === pool.pityThreshold - 1) {
```

或更清晰的写法：

```diff
- const pity = playerLogs % pool.pityThreshold;
- if (pity > pool.pityThreshold - 1) {
+ const pity = (playerLogs + 1) % pool.pityThreshold;
+ if (pity === 0) {
```

### 4. 解释根因

CodeM 会用自然语言解释：
> "保底逻辑的取模和判断条件不匹配。`playerLogs % 90` 的值域是 0-89，
> 而 `> 89` 永远不成立。正确做法是在第 90 抽（即 `playerLogs % 90 === 89`，
> 或者下一抽 `=== 0`）时触发保底。这是典型的 off-by-one。"

## 预期输出

- 修改 `gacha.service.ts` 1-2 行
- 修复后：连续抽 90 发必出 SSR（常驻池）/ 80 发必出（限定池）
- 可选：补充保底测试

## 讲解话术

> "观众弹幕问'为什么抽不到 SSR'。传统做法：你自己打开 IDE，翻到抽卡文件，
> 读保底逻辑，脑算取模，发现 off-by-one。少说 5 分钟。
>
> CodeM 做的事：**你说一句话，它自己读代码、自己算、自己解释根因**。
> 而且它解释的方式——'取模值域是 0-89，>89 永远不成立'——
> 就像一个资深同事在白板前给你讲。这就是 wow moment：
> 不是'AI 帮你写代码'，而是'AI 帮你**想问题**'。"

## 录屏建议

1. 先展示弹幕/反馈（可以 PPT 模拟一条）
2. 对 CodeM 说指令，展示它读代码 + 分析的过程
3. **重点展示 CodeM 的自然语言解释**——这是 wow 点
4. 修复后再抽 90 发，SSR 必出
5. 收尾："从弹幕到修复，全程没碰键盘"

## 会议现场变体

如果是大型会议（100+ 人），可以升级为交互式：

> "现场有没有观众想看什么 bug？说出来我让 CodeM 查。"

预设几个安全的问题：
- "为什么我的钻石有时候变成负数？"（→ 引导到 1-A 场景）
- "排行榜刷新为什么这么慢？"（→ 引导到 4-A 场景）
- "暴击伤害怎么比普攻还低？"（→ 引导到 1-B 场景）

CodeM 能对任意一个给出根因分析，展示**通用推理能力**而非 scripted demo。
