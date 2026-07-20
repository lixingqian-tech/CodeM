import { prisma } from "../lib/prisma.js";
import type { Rarity } from "@codem/shared";

// 抽卡核心逻辑 —— 修复版：用事务 + 乐观锁消除「先查后扣」竞态
//
// 修复：把「读余额 + 校验 + 扣减」三步放进 prisma.$transaction，
// 扣减时在 where 上加 diamonds >= totalCost 的乐观锁条件。
// 高并发下若余额已被其他请求扣到不足，update 会因 where 不匹配
// 抛出 P2025（或 P2016），据此转成「钻石不足」错误，保证钻石不会变负数。
export async function drawGacha(playerId: string, poolId: string, count: 1 | 10) {
  const pool = await prisma.gachaPool.findUniqueOrThrow({ where: { id: poolId } });
  const totalCost = pool.costPerDraw * count;

  // ✅ 原子的「读余额 + 校验 + 扣减」：事务 + 乐观锁
  // 在事务内用 update 的 where 子句带 diamonds >= totalCost 条件做乐观锁，
  // 不满足条件的并发请求会抛 P2025（记录不匹配 where）→ 转成「钻石不足」。
  // SQLite 并发写会互相阻塞，给足事务超时避免「Transaction already closed」。
  const updated = await prisma.$transaction(
    async (tx) => {
    // 读余额用于错误信息语义（与原错误信息保持一致）
    const player = await tx.player.findUniqueOrThrow({ where: { id: playerId } });

    if (player.diamonds < totalCost) {
      throw new Error(`钻石不足：需要 ${totalCost}，当前 ${player.diamonds}`);
    }

    // 乐观锁扣减：where 带 diamonds >= totalCost。
    // 并发下若余额已被扣到不足，update 不会命中任何行，
    // Prisma 会抛出 P2025（"An operation failed because it depends on
    // one or more records that were required but not found"）。
    try {
      return await tx.player.update({
        where: { id: playerId, diamonds: { gte: totalCost } },
        data: { diamonds: { decrement: totalCost } },
      });
    } catch (e: any) {
      // P2025: where 条件未命中（余额已被并发请求扣到不足）
      // P2016: 记录不存在 / 条件不满足的变异
      if (e?.code === "P2025" || e?.code === "P2016") {
        // 重新读一次最新余额用于错误信息（保持原语义）
        const latest = await tx.player.findUniqueOrThrow({ where: { id: playerId } });
        throw new Error(`钻石不足：需要 ${totalCost}，当前 ${latest.diamonds}`);
      }
      throw e;
    }
  },
{ timeout: 15000, maxWait: 20000 }
  );

  // 抽卡结果生成保持在事务外，避免长事务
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
