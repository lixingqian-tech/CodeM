import { prisma } from "../lib/prisma.js";
import type { Rarity } from "@codem/shared";

// 抽卡核心逻辑 —— ✅ 修复版：事务 + 乐观锁（条件更新），杜绝并发刷钻石
//
// 修复要点：
// 1. 用 prisma.$transaction 包裹「读余额 + 校验 + 扣减」，使三步原子化。
// 2. 扣减改用 tx.$executeRaw 执行条件 UPDATE（WHERE diamonds >= totalCost），
//    通过 affected_rows===1 实现乐观锁；为 0 时抛「钻石不足或并发竞争」错误。
// 3. 事务内读取最新余额用 tx.player.findUniqueOrThrow（走事务连接）。
// 4. 抽卡结果生成（roll/pick/create）放在事务外，避免长事务。
// 5. 事务配置 { timeout: 15000, maxWait: 20000 }。
export async function drawGacha(playerId: string, poolId: string, count: 1 | 10) {
  const pool = await prisma.gachaPool.findUniqueOrThrow({ where: { id: poolId } });
  const totalCost = pool.costPerDraw * count;

  // ✅ 事务保护「读 + 校验 + 扣减」三步，原子化
  const updated = await prisma.$transaction(
    async (tx) => {
      // 1) 事务内读取最新余额（走事务连接，确保读到一致快照）
      const player = await tx.player.findUniqueOrThrow({ where: { id: playerId } });

      // 2) 应用层预校验（给出更友好的错误信息）
      if (player.diamonds < totalCost) {
        throw new Error(`钻石不足：需要 ${totalCost}，当前 ${player.diamonds}`);
      }

      // 3) 乐观锁扣减：条件 UPDATE —— 只有余额仍 >= totalCost 时才会扣减。
      //    Prisma 的 update 不支持在 where 里对非唯一字段（diamonds）加条件，
      //    故改用 $executeRaw，通过 affected_rows===1 判断是否扣减成功。
      const result = await tx.$executeRaw`UPDATE Player SET diamonds = diamonds - ${totalCost} WHERE id = ${playerId} AND diamonds >= ${totalCost}`;

      if (result !== 1) {
        // 并发竞争下：本事务校验通过，但其他事务已先扣减导致余额不再充足
        throw new Error("钻石不足或并发竞争，请重试");
      }

      // 4) 返回扣减后的最新余额（事务内回读）
      const refreshed = await tx.player.findUniqueOrThrow({ where: { id: playerId } });
      return refreshed;
    },
    { timeout: 15000, maxWait: 20000 }
  );

  // 事务外生成抽卡结果，避免长事务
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
