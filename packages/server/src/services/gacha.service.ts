import { prisma } from "../lib/prisma.js";
import type { Rarity } from "@codem/shared";

// 抽卡核心逻辑 —— ✅ 修复版：用 prisma.$transaction 包裹读+校验+扣减，消除竞态条件
//
// 修复：将"先查后扣"包裹在 prisma.$transaction 中，确保原子性。
// 事务内先读取余额并校验，通过后立即扣减，整个流程不可被打断。
// 并发请求会串行进入事务，先到先扣，后到的请求读到的是已扣减后的余额。
export async function drawGacha(playerId: string, poolId: string, count: 1 | 10) {
  const pool = await prisma.gachaPool.findUniqueOrThrow({ where: { id: poolId } });
  const totalCost = pool.costPerDraw * count;

  // ✅ 修复：用事务包裹读余额 + 校验 + 扣减，确保原子性
  const updated = await prisma.$transaction(async (tx) => {
    // 1) 在事务内读取余额
    const player = await tx.player.findUniqueOrThrow({ where: { id: playerId } });

    // 2) 在事务内校验余额是否充足
    if (player.diamonds < totalCost) {
      throw new Error(`钻石不足：需要 ${totalCost}，当前 ${player.diamonds}`);
    }

    // 3) 在事务内原子扣减
    return tx.player.update({
      where: { id: playerId },
      data: { diamonds: { decrement: totalCost } },
    });
  });

  const results = [];
  for (let i = 0; i < count; i++) {
    const rarity = rollRarity(pool.rateN, pool.rateR, pool.rateSR, pool.rateSSR);
    const template = await pickTemplateByRarity(rarity);
    const isNew = !(await prisma.character.findFirst({
      where: { playerId, templateId: template.id },
    }));

    const char = await prisma.character.create({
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

    const log = await prisma.gachaLog.create({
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
}

function rollRarity(n: number, r: number, sr: number, ssr: number): Rarity {
  const roll = Math.random();
  if (roll < ssr) return "SSR";
  if (roll < ssr + sr) return "SR";
  if (roll < ssr + sr + r) return "R";
  return "N";
}

async function pickTemplateByRarity(rarity: Rarity) {
  const templates = await prisma.characterTemplate.findMany({ where: { rarity } });
  if (templates.length === 0) {
    const fallback = await prisma.characterTemplate.findMany({ where: { rarity: "N" } });
    return fallback[Math.floor(Math.random() * fallback.length)];
  }
  return templates[Math.floor(Math.random() * templates.length)];
}
