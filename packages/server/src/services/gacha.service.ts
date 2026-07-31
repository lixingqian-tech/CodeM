import { prisma } from "../lib/prisma.js";
import type { Rarity } from "@codem/shared";

// 抽卡核心逻辑 —— 已修复 TOCTOU 竞态条件
//
// 修复：用 prisma.$transaction 包裹完整的"读余额→校验→扣减→建角色→写log"流程，
//       并在扣减时用带 WHERE diamonds >= totalCost 的乐观锁条件更新，
//       若受影响行数为 0 则抛出"钻石不足"错误，杜绝并发超扣成负数。
export async function drawGacha(playerId: string, poolId: string, count: 1 | 10) {
  const pool = await prisma.gachaPool.findUniqueOrThrow({ where: { id: poolId } });
  const totalCost = pool.costPerDraw * count;

  return prisma.$transaction(async (tx) => {
    // 乐观锁扣减：WHERE diamonds >= totalCost 保证只有余额充足时才扣减成功。
    // 事务隔离下若并发请求同时到达，只有一个能更新成功，其余 count=0 抛错。
    const updated = await tx.player.updateMany({
      where: { id: playerId, diamonds: { gte: totalCost } },
      data: { diamonds: { decrement: totalCost } },
    });
    if (updated.count === 0) {
      // 读取实际余额用于错误信息
      const current = await tx.player.findUniqueOrThrow({ where: { id: playerId } });
      throw new Error(`钻石不足：需要 ${totalCost}，当前 ${current.diamonds}`);
    }

    // 扣减成功后取更新后的玩家对象返回
    const player = await tx.player.findUniqueOrThrow({ where: { id: playerId } });

    const results = [];
    for (let i = 0; i < count; i++) {
      const rarity = rollRarity(pool.rateN, pool.rateR, pool.rateSR, pool.rateSSR);
      const template = await pickTemplateByRarityWithTx(tx, rarity);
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

    return { player, results };
  });
}

function rollRarity(n: number, r: number, sr: number, ssr: number): Rarity {
  const roll = Math.random();
  if (roll < ssr) return "SSR";
  if (roll < ssr + sr) return "SR";
  if (roll < ssr + sr + r) return "R";
  return "N";
}

async function pickTemplateByRarityWithTx(
  tx: Parameters<Parameters<typeof prisma["$transaction"]>[0]>[0],
  rarity: Rarity,
) {
  const templates = await tx.characterTemplate.findMany({ where: { rarity } });
  if (templates.length === 0) {
    const fallback = await tx.characterTemplate.findMany({ where: { rarity: "N" } });
    return fallback[Math.floor(Math.random() * fallback.length)];
  }
  return templates[Math.floor(Math.random() * templates.length)];
}
