/**
 * 抽卡并发刷钻石 Bug 复现脚本
 *
 * 用法（在 demo/bug-gacha-race 分支）：
 *   pnpm --filter @codem/server exec tsx scripts/reproduce-race.ts
 *
 * 预期输出（BUG 版本）：钻石被扣成负数 / 超扣
 * 修复后（main 分支）：钻石精确扣除，无超扣
 */
import { prisma } from "../src/lib/prisma.js";
import { drawGacha } from "../src/services/gacha.service.js";

async function main() {
  // 准备一个干净的测试玩家：1000 钻石
  const player = await prisma.player.create({
    data: { username: `race-test-${Date.now()}`, diamonds: 1000 },
  });
  const pool = await prisma.gachaPool.findUniqueOrThrow({ where: { id: "standard" } });
  const cost = pool.costPerDraw; // 120
  const diamondsBefore = player.diamonds;

  console.log("=== 抽卡并发刷钻石 Bug 复现 ===");
  console.log(`玩家: ${player.username} (id=${player.id})`);
  console.log(`初始钻石: ${diamondsBefore}`);
  console.log(`卡池: ${pool.name}, 单抽消耗: ${cost} 钻石`);
  console.log(`理论上最多可抽: ${Math.floor(diamondsBefore / cost)} 次 (应剩 ${diamondsBefore % cost})`);
  console.log();

  // 并发发起 10 次单抽（1000 钻石最多只能成功 8 次）
  const CONCURRENT = 10;
  console.log(`>>> 并发发起 ${CONCURRENT} 次单抽...`);
  const promises = Array.from({ length: CONCURRENT }, () =>
    drawGacha(player.id, pool.id, 1).then(
      () => ({ ok: true }),
      (e: Error) => ({ ok: false, error: e.message })
    )
  );
  const results = await Promise.all(promises);

  const successes = results.filter((r) => r.ok).length;
  const failures = results.filter((r) => !r.ok).length;

  const after = await prisma.player.findUniqueOrThrow({ where: { id: player.id } });
  const diamondsAfter = after.diamonds;
  const actualDeducted = diamondsBefore - diamondsAfter;
  const expectedDeducted = successes * cost;

  console.log();
  console.log("=== 结果 ===");
  console.log(`成功次数: ${successes}`);
  console.log(`失败次数: ${failures}`);
  console.log(`实际扣除钻石: ${actualDeducted}`);
  console.log(`应扣除钻石:   ${expectedDeducted} (成功数 × ${cost})`);
  console.log(`剩余钻石: ${diamondsAfter}`);
  console.log();

  // 关键判定
  if (diamondsAfter < 0) {
    console.log("🔴 BUG 复现：钻石变成负数！");
  } else if (successes > Math.floor(diamondsBefore / cost)) {
    console.log(`🔴 BUG 复现：成功 ${successes} 次 > 理论上限 ${Math.floor(diamondsBefore / cost)} 次（钻石被刷了）`);
  } else if (actualDeducted !== expectedDeducted) {
    console.log(`🔴 BUG 复现：实际扣除 ${actualDeducted} ≠ 应扣除 ${expectedDeducted}`);
  } else {
    console.log("🟢 未复现：扣除精确（可能并发不够，或已修复）");
  }

  // 清理
  await prisma.character.deleteMany({ where: { playerId: player.id } });
  await prisma.gachaLog.deleteMany({ where: { playerId: player.id } });
  await prisma.player.delete({ where: { id: player.id } });

  process.exit(diamondsAfter < 0 || successes > Math.floor(diamondsBefore / cost) ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
