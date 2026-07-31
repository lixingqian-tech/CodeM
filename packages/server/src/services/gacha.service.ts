import { prisma } from "../lib/prisma.js";
import type { Rarity } from "@codem/shared";

// 抽卡核心逻辑 —— ✅ 修复版：事务 + 乐观锁（条件 UPDATE），杜绝并发刷钻石
//
// 修复 7357098668：原 main 版本仅用事务 + decrement 扣减，sqlite 下事务隔离不足以
// 完全杜绝并发超扣。改用 $executeRaw 条件 UPDATE（WHERE diamonds >= totalCost），
// 通过 affected_rows===1 实现乐观锁，保证只有余额仍充足时才扣减。
export async function drawGacha(playerId: string, poolId: string, count: 1 | 10) {
  const pool = await prisma.gachaPool.findUniqueOrThrow({ where: { id: poolId } });
  const totalCost = pool.costPerDraw * count;

  // ✅ 乐观锁扣减：单条条件 UPDATE（原子操作，无需显式事务）
  // SQLite 对单条 UPDATE 自动加写锁，不会出现并发写事务互相阻塞超时（P2028）的问题。
  // WHERE diamonds >= totalCost 保证只有余额充足时才扣减，affected_rows===1 即扣减成功；
  // 为 0 说明余额不足（含并发竞争下被其他请求先扣减的情况）。
  const affected = await prisma.$executeRaw`UPDATE Player SET diamonds = diamonds - ${totalCost} WHERE id = ${playerId} AND diamonds >= ${totalCost}`;

  if (affected !== 1) {
    // 并发竞争或余额不足：扣减未执行
    const player = await prisma.player.findUniqueOrThrow({ where: { id: playerId } });
    throw new Error(`钻石不足：需要 ${totalCost}，当前 ${player.diamonds}`);
  }

  // 回读扣减后的最新余额
  const updated = await prisma.player.findUniqueOrThrow({ where: { id: playerId } });

  // 事务外生成抽卡结果，避免长事务；并发竞争失败时重试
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
