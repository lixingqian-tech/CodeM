import { describe, it, expect, beforeAll } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { drawGacha } from "../src/services/gacha.service.js";

// 并发抽卡测试 —— 修复版：事务 + 乐观锁（条件 UPDATE）保护下钻石不会被刷
describe("抽卡并发安全（修复版）", () => {
  let playerId: string;

  beforeAll(async () => {
    const player = await prisma.player.create({
      data: { username: `test-race-${Date.now()}`, diamonds: 1000 },
    });
    playerId = player.id;
  });

  it("并发 10 次单抽，成功次数 <= 理论上限，钻石不超扣不负数（修复版）", async () => {
    const pool = await prisma.gachaPool.findUniqueOrThrow({ where: { id: "standard" } });
    const cost = pool.costPerDraw; // 120
    const before = await prisma.player.findUniqueOrThrow({ where: { id: playerId } });
    const diamondsBefore = before.diamonds;
    const maxAllowed = Math.floor(diamondsBefore / cost); // 理论上限

    // 并发发起 10 次抽卡
    const promises = Array.from({ length: 10 }, () =>
      drawGacha(playerId, pool.id, 1).catch((e) => ({ error: e.message }))
    );
    const results = await Promise.all(promises);

    const successes = results.filter((r) => !("error" in r));
    const failures = results.filter((r) => "error" in r);

    const after = await prisma.player.findUniqueOrThrow({ where: { id: playerId } });

    // ✅ 修复版断言：并发安全，不超扣不负数
    // 1) 总请求数 = 成功 + 失败
    expect(failures.length + successes.length).toBe(10);

    // 2) 成功次数 <= 理论上限（不会被超额刷出）
    expect(successes.length).toBeLessThanOrEqual(maxAllowed);

    // 3) 钻石不会被扣成负数
    expect(after.diamonds).toBeGreaterThanOrEqual(0);

    // 4) 扣减量 === 成功次数 × cost（无超扣无少扣）
    expect(diamondsBefore - after.diamonds).toBe(successes.length * cost);
  });
});
