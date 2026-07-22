import { prisma } from "../lib/prisma.js";
import type { Rarity } from "@codem/shared";

// 抽卡核心逻辑 —— 修复竞态条件：用 prisma.$transaction 包裹「读余额 + 校验 + 扣减 + 生成角色 + 写日志」
export async function drawGacha(playerId: string, poolId: string, count: 1 | 10) {
  const pool = await prisma.gachaPool.findUniqueOrThrow({ where: { id: poolId } });
  const totalCost = pool.costPerDraw * count;

  // ✅ 修复：用事务 + 原子扣减，避免 TOCTOU 竞态
  const result = await prisma.$transaction(async (tx) => {
    // 事务内读取余额
    const player = await tx.player.findUniqueOrThrow({ where: { id: playerId } });

    // 事务内校验 diamonds >= totalCost
    if (player.diamonds < totalCost) {
      throw new Error(`钻石不足：需要 ${totalCost}，当前 ${player.diamonds}`);
    }

    // 原子扣减（事务内）
    const updated = await tx.player.update({
      where: { id: playerId },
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
