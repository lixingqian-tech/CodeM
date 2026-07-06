import { prisma } from "../lib/prisma.js";
import type { Rarity } from "@codem/shared";

// 抽卡核心逻辑 —— ⚠️ demo/bug-gacha-race 分支：有竞态条件的 BUG 版本
//
// BUG：先查询余额、判断充足，再单独发起扣减 —— 两次查询之间没有事务/锁保护。
// 高并发下多个请求会读到相同余额，全部通过校验，导致钻石被"刷"出负数。
// 正确修复见 main 分支：用 prisma.$transaction 包裹读+校验+扣减。
export async function drawGacha(playerId: string, poolId: string, count: 1 | 10) {
  const pool = await prisma.gachaPool.findUniqueOrThrow({ where: { id: poolId } });
  const totalCost = pool.costPerDraw * count;

  // ❌ BUG：非原子的"先查后扣"
  // 1) 先读余额
  const player = await prisma.player.findUniqueOrThrow({ where: { id: playerId } });

  // 2) 在应用层判断余额是否充足（此时其他并发请求可能也读到了同样的余额）
  if (player.diamonds < totalCost) {
    throw new Error(`钻石不足：需要 ${totalCost}，当前 ${player.diamonds}`);
  }

  // 3) 独立发起扣减 —— 没有 WHERE diamonds >= totalCost 的乐观锁保护，
  //    也没有事务包裹，多个请求都能执行到这里，钻石会被扣成负数
  const updated = await prisma.player.update({
    where: { id: playerId },
    data: { diamonds: { decrement: totalCost } },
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
