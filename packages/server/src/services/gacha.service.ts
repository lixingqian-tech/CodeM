import { prisma } from "../lib/prisma.js";
import type { Rarity } from "@codem/shared";

// 抽卡核心逻辑 —— ✅ 修复版：使用事务 + 原子扣减，避免竞态条件
//
// 修复要点：
// 1. 整个抽卡流程（读余额 → 校验 → 扣减 → 生成结果 → 创建角色 → 记录日志）
//    包裹在 prisma.$transaction 中，保证原子性。
// 2. 扣减使用乐观锁条件更新：WHERE diamonds >= totalCost，
//    余额不足时 Prisma 匹配 0 行抛错，阻止超额扣减。
// 3. pickTemplateByRarity 接收 tx 参数，在事务内查询模板。
export async function drawGacha(playerId: string, poolId: string, count: 1 | 10) {
  const pool = await prisma.gachaPool.findUniqueOrThrow({ where: { id: poolId } });
  const totalCost = pool.costPerDraw * count;

  // ✅ 修复：用事务包裹整个抽卡流程 + 原子条件扣减，避免竞态
  // 增加超时和 maxWait，避免 SQLite 并发下事务被过早回滚
  const result = await prisma.$transaction(async (tx) => {
    // 读取玩家余额（事务内）
    const player = await tx.player.findUniqueOrThrow({ where: { id: playerId } });

    if (player.diamonds < totalCost) {
      throw new Error(`钻石不足：需要 ${totalCost}，当前 ${player.diamonds}`);
    }

    // ✅ 原子扣减（乐观锁）：WHERE diamonds >= totalCost
    // 如果并发请求已扣完余额，此 update 匹配 0 行，Prisma 抛 P2025 错误，
    // 事务回滚，阻止超额扣减。
    const updated = await tx.player.update({
      where: { id: playerId, diamonds: { gte: totalCost } },
      data: { diamonds: { decrement: totalCost } },
    });

    const results = [];
    for (let i = 0; i < count; i++) {
      const rarity = rollRarity(pool.rateN, pool.rateR, pool.rateSR, pool.rateSSR);
      const template = await pickTemplateByRarity(tx, rarity);
      const isNew = !(await tx.character.findFirst({
        where: { playerId, templateId: template.id },
      }));

      const char = await tx.character.create({
        data: {
          playerId,
          templateId: template.id,
          name: template.name,
          rarity: template.rarity,
          level: 1,
          attack: template.baseAtk,
          defense: template.baseDef,
          hp: template.baseHp,
          critRate: template.baseCrit,
          critDamage: template.baseCritDmg,
        },
      });

      const log = await tx.gachaLog.create({
        data: {
          playerId,
          poolId,
          characterName: template.name,
          rarity: template.rarity,
          isNew,
          pityCounter: 0,
        },
      });

      results.push({ character: char, isNew, drawId: log.id });
    }

    return { player: updated, results };
  }, {
timeout: 30000,
  maxWait: 30000,
});

  return result;
}

function rollRarity(n: number, r: number, sr: number, ssr: number): Rarity {
  const roll = Math.random();
  if (roll < ssr) return "SSR";
  if (roll < ssr + sr) return "SR";
  if (roll < ssr + sr + r) return "R";
  return "N";
}

async function pickTemplateByRarity(
  tx: Parameters<Parameters<typeof prisma["$transaction"]>[0]>[0],
  rarity: Rarity
) {
  const templates = await tx.characterTemplate.findMany({ where: { rarity } });
  if (templates.length === 0) {
    // 降级到 N
    const fallback = await tx.characterTemplate.findMany({ where: { rarity: "N" } });
    return fallback[Math.floor(Math.random() * fallback.length)];
  }
  return templates[Math.floor(Math.random() * templates.length)];
}
