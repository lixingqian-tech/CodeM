import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const CHARACTER_TEMPLATES = [
  // SSR
  { name: "星辰剑姬·艾莉娅", rarity: "SSR", baseAtk: 320, baseDef: 180, baseHp: 2400, baseCrit: 0.25, baseCritDmg: 2.0, skillName: "星辉斩", skillDesc: "对单体造成 300% 攻击力伤害" },
  { name: "暗影法师·赫尔墨斯", rarity: "SSR", baseAtk: 410, baseDef: 120, baseHp: 1800, baseCrit: 0.20, baseCritDmg: 2.2, skillName: "虚空崩裂", skillDesc: "对全体造成 180% 攻击力伤害" },
  { name: "圣光骑士·加百列", rarity: "SSR", baseAtk: 260, baseDef: 280, baseHp: 3200, baseCrit: 0.15, baseCritDmg: 1.8, skillName: "神圣裁决", skillDesc: "对单体造成 250% 伤害并眩晕 1 回合" },
  // SR
  { name: "炎之魔女·莉莉丝", rarity: "SR", baseAtk: 240, baseDef: 100, baseHp: 1500, baseCrit: 0.18, baseCritDmg: 1.8, skillName: "烈焰风暴", skillDesc: "对全体造成 120% 攻击力伤害" },
  { name: "冰霜游侠·凛", rarity: "SR", baseAtk: 220, baseDef: 140, baseHp: 1700, baseCrit: 0.22, baseCritDmg: 1.9, skillName: "冰锥射击", skillDesc: "对单体造成 200% 伤害并减速" },
  { name: "雷霆战士·托尔", rarity: "SR", baseAtk: 260, baseDef: 160, baseHp: 1900, baseCrit: 0.16, baseCritDmg: 1.7, skillName: "雷神之锤", skillDesc: "对单体造成 220% 伤害" },
  // R
  { name: "见习剑士·艾伦", rarity: "R", baseAtk: 150, baseDef: 90, baseHp: 1000, baseCrit: 0.12, baseCritDmg: 1.5, skillName: "连斩", skillDesc: "对单体造成 150% 伤害" },
  { name: "森林猎人·席琳", rarity: "R", baseAtk: 140, baseDef: 80, baseHp: 950, baseCrit: 0.14, baseCritDmg: 1.6, skillName: "精准射击", skillDesc: "对单体造成 160% 伤害" },
  { name: "炼金术士·妮娜", rarity: "R", baseAtk: 120, baseDef: 100, baseHp: 1100, baseCrit: 0.10, baseCritDmg: 1.5, skillName: "毒雾", skillDesc: "对全体造成 80% 伤害并中毒" },
  // N
  { name: "村民·甲", rarity: "N", baseAtk: 80, baseDef: 60, baseHp: 600, baseCrit: 0.05, baseCritDmg: 1.2, skillName: null, skillDesc: null },
  { name: "村民·乙", rarity: "N", baseAtk: 70, baseDef: 70, baseHp: 650, baseCrit: 0.05, baseCritDmg: 1.2, skillName: null, skillDesc: null },
  { name: "卫兵·丙", rarity: "N", baseAtk: 90, baseDef: 90, baseHp: 700, baseCrit: 0.05, baseCritDmg: 1.2, skillName: null, skillDesc: null },
];

const RECHARGE_PRODUCTS = [
  { name: "月卡", amountCny: 3000, diamonds: 300, bonus: 30 },
  { name: "60 钻石", amountCny: 600, diamonds: 60, bonus: 0 },
  { name: "328 钻石", amountCny: 32800, diamonds: 3280, bonus: 328 },
  { name: "648 钻石", amountCny: 64800, diamonds: 6480, bonus: 648 },
  { name: "首充双倍·648", amountCny: 64800, diamonds: 6480, bonus: 6480 },
];

async function main() {
  console.log("🌱 Seeding database...");

  // 角色模板
  for (const tpl of CHARACTER_TEMPLATES) {
    await prisma.characterTemplate.upsert({
      where: { id: tpl.name },
      update: {},
      create: { id: tpl.name, ...tpl },
    });
  }
  console.log(`✅ ${CHARACTER_TEMPLATES.length} character templates`);

  // 充值商品
  for (const prod of RECHARGE_PRODUCTS) {
    await prisma.rechargeProduct.upsert({
      where: { id: prod.name },
      update: {},
      create: { id: prod.name, ...prod },
    });
  }
  console.log(`✅ ${RECHARGE_PRODUCTS.length} recharge products`);

  // 玩家
  const players = await Promise.all(
    ["Alice", "Bob", "Charlie", "Diana", "Eve", "Frank", "Grace", "Henry"].map((name, i) =>
      prisma.player.upsert({
        where: { username: name },
        update: {},
        create: {
          username: name,
          level: 10 + i * 5,
          exp: i * 1000,
          coins: 5000 + i * 500,
          diamonds: 500 + i * 100,
          rating: 1000 + i * 50,
        },
      })
    )
  );
  console.log(`✅ ${players.length} players`);

  // 给每个玩家发几个角色
  const templates = await prisma.characterTemplate.findMany();
  for (const player of players) {
    const owned = templates.slice(0, 4 + Math.floor(Math.random() * 3));
    for (const tpl of owned) {
      const level = 1 + Math.floor(Math.random() * 30);
      await prisma.character.create({
        data: {
          playerId: player.id,
          templateId: tpl.id,
          name: tpl.name,
          rarity: tpl.rarity,
          level,
          attack: Math.round(tpl.baseAtk * (1 + level * 0.05)),
          defense: Math.round(tpl.baseDef * (1 + level * 0.05)),
          hp: Math.round(tpl.baseHp * (1 + level * 0.05)),
          critRate: tpl.baseCrit,
          critDamage: tpl.baseCritDmg,
        },
      });
    }
  }
  console.log(`✅ characters assigned`);

  // 抽卡池
  await prisma.gachaPool.upsert({
    where: { id: "standard" },
    update: {},
    create: {
      id: "standard",
      name: "常驻祈愿",
      costPerDraw: 120,
      currency: "diamond",
      rateN: 0.60,
      rateR: 0.27,
      rateSR: 0.10,
      rateSSR: 0.03,
      pityThreshold: 90,
      bannerEndsAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
  });
  await prisma.gachaPool.upsert({
    where: { id: "limited" },
    update: {},
    create: {
      id: "limited",
      name: "限定祈愿·星辰剑姬",
      costPerDraw: 160,
      currency: "diamond",
      rateN: 0.50,
      rateR: 0.30,
      rateSR: 0.15,
      rateSSR: 0.05,
      pityThreshold: 80,
      bannerEndsAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  });
  console.log(`✅ 2 gacha pools`);

  // 公会
  const guild1 = await prisma.guild.upsert({
    where: { name: "星辰骑士团" },
    update: {},
    create: { name: "星辰骑士团", leaderId: players[0].id, level: 3, maxMembers: 50, fund: 12000 },
  });
  const guild2 = await prisma.guild.upsert({
    where: { name: "暗影联盟" },
    update: {},
    create: { name: "暗影联盟", leaderId: players[3].id, level: 2, maxMembers: 50, fund: 8000 },
  });
  await prisma.player.update({ where: { id: players[0].id }, data: { guildId: guild1.id } });
  await prisma.player.update({ where: { id: players[1].id }, data: { guildId: guild1.id } });
  await prisma.player.update({ where: { id: players[3].id }, data: { guildId: guild2.id } });
  await prisma.player.update({ where: { id: players[4].id }, data: { guildId: guild2.id } });
  console.log(`✅ 2 guilds`);

  console.log("🎉 Seed complete!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
