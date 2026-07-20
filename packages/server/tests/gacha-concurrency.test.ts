import { describe, it, expect, beforeAll } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { drawGacha } from "../src/services/gacha.service.js";

// 并发抽卡测试 —— 修复版：严格断言并发安全
// 修复后（fix/gacha-race-7357098668）：事务 + 乐观锁保证
// 成功次数 <= 理论上限、钻石不会被扣成负数、扣减量与成功次数一致。
describe("抽卡并发安全（修复版：事务 + 乐观锁）", () => {
  let playerId: string;

  beforeAll(async () => {
    const player = await prisma.player.create({
      data: { username: `test-race-${Date.now()}`, diamonds: 1000 },
    });
    playerId = player.id;
  });

  it("并发 10 次单抽：不超额、不负数、扣减量一致", async () => {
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

    // 10 次请求都有明确结果（成功或失败）
    expect(failures.length + successes.length).toBe(10);

    // 核心断言 1：成功次数不得超过理论上限
    expect(successes.length).toBeLessThanOrEqual(maxAllowed);

    // 核心断言 2：钻石绝不会被扣成负数
    expect(after.diamonds).toBeGreaterThanOrEqual(0);

    // 核心断言 3：实际扣减量 === 成功次数 × 单抽花费（无超扣、无少扣）
    expect(diamondsBefore - after.diamonds).toBe(successes.length * cost);

    // 并发隔离较强时，可能恰好串行化全部成功（successes === maxAllowed），
    // 此时也属正常；只要不超额、不负数、扣减一致即通过。
    if (successes.length < maxAllowed) {
      console.warn(
        `ℹ️ 部分请求因并发乐观锁被拒（正常）：成功 ${successes.length}/${maxAllowed}，` +
          `失败 ${failures.length}，剩余 ${after.diamonds}`
      );
    }
  });
});
