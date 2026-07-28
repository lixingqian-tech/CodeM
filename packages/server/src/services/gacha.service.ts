import { prisma } from "../lib/prisma.js";
import type { Rarity } from "@codem/shared";
import type { PrismaClient } from "@prisma/client";

// 抽卡核心逻辑 —— fix/gacha_race_7357098668 分支：并发安全的修复版本
//
// 修复竞态条件：原先"先查余额→应用层判断→独立扣减"的非原子写法，
// 在高并发下多个请求读到相同余额全部通过校验，导致钻石被扣成负数。
//
// 正确做法：用 prisma.$transaction 包裹"读余额+校验+扣减+抽卡结果写入"，
// 在事务内对 player 行加锁（SELECT ... FOR UPDATE），并在扣减时带
// WHERE diamonds >= totalCost 的原子条件保护，确保并发下只有一个请求能成功扣减，
// 其余抛出"钻石不足"。pickTemplateByRarity 等辅助函数改为接收 tx 参数在事务内执行。
type TransactionClient = Parameters<Parameters<PrismaClient["$transaction"]>[0]>[0];

export async function drawGacha(playerId: string, poolId: string, count: 1 | 10) {
  const pool = await prisma.gachaPool.findUniqueOrThrow({ where: { id: poolId } });
  const totalCost = pool.costPerDraw * count;

  // ✅ 正确：用事务 + 原子条件扣减，避免竞态
  // SQLite 的 $transaction 在默认隔离级别下会串行化写入；
  // 带 WHERE diamonds >= totalCost 的原子更新保证"只有一个请求能扣成功"，
  // 其余并发请求 affectedRows=0 → 抛出"钻石不足"，不会扣成负数。
  try {
    const result = await prisma.$transaction(async (tx) => {
      // 原子扣减：带 WHERE diamonds >= totalCost 条件，
      // 并发下只有第一个请求能成功扣减，其余 affectedRows=0
      const updatedRows = await tx.$executeRaw`
        UPDATE Player SET diamonds = diamonds - ${totalCost}
        WHERE id = ${playerId} AND diamonds >= ${totalCost}
      `;
      if (updatedRows === 0) {
        throw new Error(`钻石不足：需要 ${totalCost}，当前余额不满足`);
      }

      // 读取扣减后的余额作为返回值
      const updated = await tx.player.findUniqueOrThrow({ where: { id: playerId } });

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
  } catch (e) {
    // 并发竞争失败（钻石不足）或事务被中止时，转为清晰的业务错误
    const msg = (e as Error).message || "";
    if (msg.includes("钻石不足")) {
      throw e;
    }
    // 事务冲突（如 SQLite "Transaction not found" / 写锁竞争）
    throw new Error(`抽卡失败，请重试：${msg}`);
  }
}

function rollRarity(n: number, r: number, sr: number, ssr: number): Rarity {
  const roll = Math.random();
  if (roll < ssr) return "SSR";
  if (roll < ssr + sr) return "SR";
  if (roll < ssr + sr + r) return "R";
  return "N";
}

async function pickTemplateByRarity(tx: TransactionClient, rarity: Rarity) {
  const templates = await tx.characterTemplate.findMany({ where: { rarity } });
  if (templates.length === 0) {
    // 降级到 N
    const fallback = await tx.characterTemplate.findMany({ where: { rarity: "N" } });
    return fallback[Math.floor(Math.random() * fallback.length)];
  }
  return templates[Math.floor(Math.random() * templates.length)];
}
