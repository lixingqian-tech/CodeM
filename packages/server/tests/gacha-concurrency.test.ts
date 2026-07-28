import { describe, it, expect, beforeAll } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { drawGacha } from "../src/services/gacha.service.js";

// 并发抽卡测试 —— 修复版本：事务保护下钻石不会被刷
describe("抽卡并发安全（修复版本）", () => {
  let playerId: string;

  beforeAll(async () => {
    const player = await prisma.player.create({
      data: { username: `test-concurrency-${Date.now()}`, diamonds: 1000 },
    });
    playerId = player.id;
  });

  it("并发 10 次单抽，不会出现钻石超扣或负数（修复版本）", async () => {
    const pool = await prisma.gachaPool.findUniqueOrThrow({ where: { id: "standard" } });
    const cost = pool.costPerDraw; // 120
    const before = await prisma.player.findUniqueOrThrow({ where: { id: playerId } });
    const diamondsBefore = before.diamonds;
const maxAllowed = Math.floor(diamondsBefore / cost); // 理论成功上限

    // 并发发起 10 次抽卡
      const promises = Array.from({ length: 10 }, () =>
    drawGacha(playerId, pool.id, 1).catch((e) => ({ error: e.message }))
    );
const results = await Promise.all(promises);

    const successes = results.filter((r) => !("error" in r));
const failures = results.filter((r) => "error" in r);

    const after = await prisma.player.findUniqueOrThrow({ where: { id: playerId } });

    // 核心安全断言（修复版本必须满足）：
// 1. 成功次数不超过理论上限 —— 不会"刷"出超额抽卡
    expect(successes.length).toBeLessThanOrEqual(maxAllowed);
    // 2. 钻石不会被扣成负数
    expect(after.diamonds).toBeGreaterThanOrEqual(0);
    // 3. 实际扣除量精确等于成功次数 × 单次成本 —— 无超扣
    expect(diamondsBefore - after.diamonds).toBe(successes.length * cost);
  // 4. 10 次请求都有明确结果（成功或失败），无静默丢失
    expect(successes.length + failures.length).toBe(10);
  });
});
