import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { drawGacha } from "../src/services/gacha.service.js";

// 并发抽卡测试 —— ✅ 修复版：断言"并发安全"
// 修复后，事务 + 乐观锁保证：并发抽卡不会导致钻石变负数、不会超额扣减。
//
// 注意：SQLite 是单写入者模型，高并发下部分事务可能因写锁冲突而失败
// （抛出事务级错误而非"钻石不足"）。这些失败是安全的 —— 事务回滚，
// 钻石未被扣减。测试将所有失败（含"钻石不足"和事务冲突）统一视为
// "未成功扣减"，只验证核心安全不变式。
describe("抽卡并发安全（修复版 — 事务 + 乐观锁）", () => {
  let playerId: string;

  beforeAll(async () => {
    const player = await prisma.player.create({
      data: { username: `test-race-${Date.now()}`, diamonds: 1000 },
    });
    playerId = player.id;
  });

  beforeEach(async () => {
    // 每个测试前重置钻石到 1000，保证测试隔离
    await prisma.player.update({
      where: { id: playerId },
      data: { diamonds: 1000 },
    });
  });

  it("并发 10 次单抽（余额仅够 8 次），钻石不会被扣成负数", async () => {
    const pool = await prisma.gachaPool.findUniqueOrThrow({ where: { id: "standard" } });
    const cost = pool.costPerDraw; // 120
    const diamondsBefore = 1000;
    const maxAllowed = Math.floor(diamondsBefore / cost); // 8

    // 并发发起 10 次抽卡（超出余额上限）
    const promises = Array.from({ length: 10 }, () =>
      drawGacha(playerId, pool.id, 1).catch((e) => ({ error: e.message }))
    );
    const results = await Promise.all(promises);

    const successes = results.filter((r) => !("error" in r));
    const failures = results.filter((r) => "error" in r);

    const after = await prisma.player.findUniqueOrThrow({ where: { id: playerId } });

    // ✅ 关键安全断言 1：钻石不会被扣成负数
    expect(after.diamonds).toBeGreaterThanOrEqual(0);

    // ✅ 关键安全断言 2：成功次数不超过理论上限（不会超额成功）
    expect(successes.length).toBeLessThanOrEqual(maxAllowed);

    // ✅ 关键安全断言 3：总扣减量 = 成功次数 × 单次花费（没有超额扣减）
    const totalDeducted = diamondsBefore - after.diamonds;
    expect(totalDeducted).toBe(successes.length * cost);

    // ✅ 成功 + 失败 = 总请求数
    expect(successes.length + failures.length).toBe(10);
  }, 60000);

  it("并发 20 次单抽（余额仅够 8 次），不会超额扣减钻石", async () => {
    const pool = await prisma.gachaPool.findUniqueOrThrow({ where: { id: "standard" } });
    const cost = pool.costPerDraw; // 120
    const diamondsBefore = 1000;
    const maxAllowed = Math.floor(diamondsBefore / cost); // 8

    // 并发发起 20 次抽卡
    const promises = Array.from({ length: 20 }, () =>
      drawGacha(playerId, pool.id, 1).catch((e) => ({ error: e.message }))
    );
    const results = await Promise.all(promises);

    const successes = results.filter((r) => !("error" in r));
    const failures = results.filter((r) => "error" in r);

    const after = await prisma.player.findUniqueOrThrow({ where: { id: playerId } });

    // ✅ 钻石不为负
    expect(after.diamonds).toBeGreaterThanOrEqual(0);

    // ✅ 成功次数不超过上限
    expect(successes.length).toBeLessThanOrEqual(maxAllowed);

    // ✅ 扣减量精确等于成功次数 × 花费
    const totalDeducted = diamondsBefore - after.diamonds;
    expect(totalDeducted).toBe(successes.length * cost);

    // ✅ 剩余钻石 = 初始 - 扣减量
    expect(after.diamonds).toBe(diamondsBefore - successes.length * cost);

    // ✅ 所有请求都有结果（成功或失败）
    expect(successes.length + failures.length).toBe(20);
  }, 60000);
});
