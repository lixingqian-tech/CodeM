import { prisma } from "../lib/prisma.js";
import type { BattleLogEntry, BattleResult } from "@codem/shared";

// 战斗结算 —— 正确版本（暴击系数正确：critDamage 作为倍率）
export async function executeBattle(
  attackerCharId: string,
  defenderCharId: string,
  type: "pvp" | "pve" = "pvp"
): Promise<BattleResult> {
  const attacker = await prisma.character.findUniqueOrThrow({
    where: { id: attackerCharId },
    include: { player: true },
  });
  const defender = await prisma.character.findUniqueOrThrow({
    where: { id: defenderCharId },
    include: { player: true },
  });

  const logs: BattleLogEntry[] = [];
  let attackerHp = attacker.hp;
  let defenderHp = defender.hp;
  let turn = 0;
  const maxTurns = 30;

  while (attackerHp > 0 && defenderHp > 0 && turn < maxTurns) {
    turn++;
    // 攻击方行动
    const atkRoll = Math.random();
    const isAtkCrit = atkRoll < attacker.critRate;
    const atkDamage = computeDamage(attacker.attack, defender.defense, isAtkCrit, attacker.critDamage);
    defenderHp -= atkDamage;
    logs.push({
      turn,
      actor: "attacker",
      action: isAtkCrit ? "crit" : "attack",
      damage: atkDamage,
      description: `${attacker.name} ${isAtkCrit ? "暴击" : "攻击"} ${defender.name}，造成 ${atkDamage} 伤害`,
    });
    if (defenderHp <= 0) break;

    // 防御方反击
    const defRoll = Math.random();
    const isDefCrit = defRoll < defender.critRate;
    const defDamage = computeDamage(defender.attack, attacker.defense, isDefCrit, defender.critDamage);
    attackerHp -= defDamage;
    logs.push({
      turn,
      actor: "defender",
      action: isDefCrit ? "crit" : "attack",
      damage: defDamage,
      description: `${defender.name} ${isDefCrit ? "暴击" : "反击"} ${attacker.name}，造成 ${defDamage} 伤害`,
    });
  }

  const winner: "attacker" | "defender" = attackerHp > 0 ? "attacker" : "defender";
  const expGained = winner === "attacker" ? 50 + turn * 5 : 10;
  const coinsGained = winner === "attacker" ? 100 + turn * 10 : 20;

  let attackerRatingChange = 0;
  let defenderRatingChange = 0;
  if (type === "pvp" && defender.player) {
    const k = 32;
    const expectedA = 1 / (1 + Math.pow(10, (defender.player.rating - attacker.player.rating) / 400));
    attackerRatingChange = Math.round(k * ((winner === "attacker" ? 1 : 0) - expectedA));
    defenderRatingChange = -attackerRatingChange;
  }

  const battle = await prisma.battle.create({
    data: {
      type,
      attackerId: attacker.player.id,
      defenderId: defender.player?.id ?? "pve-stage",
      attackerCharId: attacker.id,
      defenderCharId: defender.id,
      winner,
      totalTurns: turn,
      expGained,
      coinsGained,
      attackerRatingChange,
      defenderRatingChange,
      logJson: JSON.stringify(logs),
    },
  });

  // 发放奖励
  await prisma.player.update({
    where: { id: attacker.player.id },
    data: {
      exp: { increment: expGained },
      coins: { increment: coinsGained },
      ...(type === "pvp" ? { rating: { increment: attackerRatingChange } } : {}),
    },
  });
  if (type === "pvp" && defender.player && defenderRatingChange !== 0) {
    await prisma.player.update({
      where: { id: defender.player.id },
      data: { rating: { increment: defenderRatingChange } },
    });
  }

  return {
    battleId: battle.id,
    winner,
    totalTurns: turn,
    logs,
    expGained,
    coinsGained,
    ratingChange: type === "pvp" ? { attacker: attackerRatingChange, defender: defenderRatingChange } : undefined,
  };
}

// ✅ 正确伤害公式：暴击时 baseDamage × critDamage（倍率）
function computeDamage(attack: number, defense: number, isCrit: boolean, critDamage: number): number {
  const baseDamage = Math.max(1, attack - defense * 0.5);
  const damage = isCrit ? baseDamage * critDamage : baseDamage;
  return Math.round(damage);
}
