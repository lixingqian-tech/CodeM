import { describe, it, expect, beforeAll } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { drawGacha } from "../src/services/gacha.service.js";

// 并发抽卡测试 —— main 分支正确版本：事务保护下钻石不会被刷
describe("抽卡并发安全（main 正确版本）", () => {
  let playerId: string;

  beforeAll(async () => {
    const player = await prisma.player.create({
      data: { username: `test-concurrency-${Date.now()}`, diamonds: 1000 },
    });
    playerId = player.id;
  });

  it("并发 10 次单抽，钻石扣除应精确等于总消耗，不会出现负数或超扣", async () => {
    const pool = await prisma.gachaPool.findUniqueOrThrow({ where: { id: "standard" } });
    const cost = pool.costPerDraw; // 120
    const before = await prisma.player.findUniqueOrThrow({ where: { id: playerId } });
    const diamondsBefore = before.diamonds;

    // 并发发起 10 次抽卡
    const promises = Array.from({ length: 10 }, () =>
      drawGacha(playerId, pool.id, 1).catch((e) => ({ error: e.message }))
    );
    const results = await Promise.all(promises);

    const successes = results.filter((r) => !("error" in r));
    const failures = results.filter((r) => "error" in r);

    // 1000 钻石 / 120 每次 = 最多 8 次成功，第 9、10 次应失败
    const expectedSuccesses = Math.floor(diamondsBefore / cost);

    const after = await prisma.player.findUniqueOrThrow({ where: { id: playerId } });

    expect(successes.length).toBe(expectedSuccesses);
    expect(failures.length).toBe(10 - expectedSuccesses);
    // 关键断言：扣除精确，无超扣
    expect(after.diamonds).toBe(diamondsBefore - successes.length * cost);
    expect(after.diamonds).toBeGreaterThanOrEqual(0);
  });
});
