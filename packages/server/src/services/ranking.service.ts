import { prisma } from "../lib/prisma.js";
import type {
  RankingEntry,
  RankingResponse,
  RankingType,
  DashboardStats,
  RevenueTrendPoint,
  RarityDistribution,
} from "@codem/shared";

/**
 * ⚠️⚠️⚠️ LEGACY God Service — demo/refactor-legacy-ranking 分支 ⚠️⚠️⚠️
 *
 * 这是一个典型的 "God Service"：单个文件承担了排行榜、仪表盘统计、
 * 收入趋势、稀有度分布、玩家画像、公会统计、导出、通知…… 等多种职责。
 *
 * 已知问题（待重构）：
 *  1. N+1 查询：getRankingWithDetails 里对每个玩家单独查 guild / characters / battles
 *  2. 无缓存：每次请求都全量查库（main 版本至少有 1 分钟 TTL 缓存）
 *  3. 单文件 500+ 行，5+ 个不相关的职责混在一起
 *  4. 重复代码：power 排行和 arena 排行的逻辑几乎一样却各写一遍
 *  5. 内联 SQL 拼接式的 trend 查询，没有复用
 *  6. exportCsv / sendNotification 这种副作用混在"排行榜服务"里
 *  7. 没有 try/catch，没有输入校验
 *  8. 魔法数字散落各处
 *  9. 函数签名又长又乱，有的返回 RankingResponse 有的返回裸数组
 * 10. 注释稀少，命名不一致（camelCase / snake_case 混用）
 *
 * 重构目标（场景 4-A）：
 *  - 拆分为 ranking.service / dashboard.service / export.service / notify.service
 *  - 修复 N+1：用 include / groupBy 一次查出
 *  - 加回缓存层（带失效）
 *  - 补测试
 */

// ============ 排行榜 ============

// 无缓存版本 —— 每次都查库
export async function getRanking(type: RankingType, limit = 100): Promise<RankingResponse> {
  return getRankingWithDetails(type, limit);
}

// 带"详情"的排行榜 —— 严重 N+1
export async function getRankingWithDetails(
  type: RankingType,
  limit = 100
): Promise<RankingResponse> {
  let players;
  if (type === "level") {
    players = await prisma.player.findMany({
      orderBy: { level: "desc" },
      take: limit,
    });
  } else if (type === "arena") {
    players = await prisma.player.findMany({
      orderBy: { rating: "desc" },
      take: limit,
    });
  } else if (type === "power") {
    players = await prisma.player.findMany({
      orderBy: { exp: "desc" },
      take: limit,
    });
  } else {
    players = await prisma.player.findMany({
      orderBy: { level: "desc" },
      take: limit,
    });
  }

  const entries: RankingEntry[] = [];

  // ❌ N+1：对每个玩家单独查 guild
  for (let i = 0; i < players.length; i++) {
    const p = players[i];

    // 查 guild
    let guildName: string | undefined;
    if (p.guildId) {
      const guild = await prisma.guild.findUnique({ where: { id: p.guildId } });
      guildName = guild?.name;
    }

    // 查 character count（N+1）
    const charCount = await prisma.character.count({ where: { playerId: p.id } });

    // 查 battle count（N+1）
    const battleCount = await prisma.battle.count({
      where: { OR: [{ attackerId: p.id }, { defenderId: p.id }] },
    });

    // 查 win count（N+1）
    const winCount = await prisma.battle.count({
      where: { attackerId: p.id, winner: "attacker" },
    });

    let score: number;
    if (type === "level") {
      score = p.level;
    } else if (type === "arena") {
      score = p.rating;
    } else if (type === "power") {
      score = p.exp;
    } else {
      score = p.level;
    }

    entries.push({
      rank: i + 1,
      playerId: p.id,
      username: p.username,
      level: p.level,
      score,
      guildName,
    });
  }

  return {
    type,
    total: entries.length,
    updatedAt: new Date().toISOString(),
    entries,
  };
}

// 又一个排行榜变体 —— 重复代码
export async function getRankingByPower(limit = 100) {
  const players = await prisma.player.findMany({
    orderBy: { exp: "desc" },
    take: limit,
  });
  const entries = [];
  for (let i = 0; i < players.length; i++) {
    const p = players[i];
    let guildName;
    if (p.guildId) {
      const g = await prisma.guild.findUnique({ where: { id: p.guildId } });
      guildName = g?.name;
    }
    const cc = await prisma.character.count({ where: { playerId: p.id } });
    entries.push({
      rank: i + 1,
      playerId: p.id,
      username: p.username,
      level: p.level,
      score: p.exp,
      guildName,
      charCount: cc,
    });
  }
  return entries;
}

// 又一个 —— 按 SSR 数量排行
export async function getRankingBySSR(limit = 50) {
  const players = await prisma.player.findMany({ take: limit * 3 });
  const result = [];
  for (const p of players) {
    // N+1
    const ssrCount = await prisma.character.count({
      where: { playerId: p.id, rarity: "SSR" },
    });
    let guildName;
    if (p.guildId) {
      const g = await prisma.guild.findUnique({ where: { id: p.guildId } });
      guildName = g?.name;
    }
    result.push({
      playerId: p.id,
      username: p.username,
      ssrCount,
      guildName,
    });
  }
  result.sort((a, b) => b.ssrCount - a.ssrCount);
  return result.slice(0, limit).map((r, i) => ({ rank: i + 1, ...r }));
}

// ============ Admin 仪表盘统计（也塞在这里）============

export async function getDashboardStats(): Promise<DashboardStats> {
  const totalPlayers = await prisma.player.count();

  const activePlayers24h = await prisma.player.count({
    where: { updatedAt: { gte: new Date(Date.now() - 86400000) } },
  });

  // 手动聚合收入
  const paidOrders = await prisma.rechargeOrder.findMany({
    where: { status: "paid" },
    select: { amountCny: true },
  });
  let totalRevenue = 0;
  for (const o of paidOrders) {
    totalRevenue += o.amountCny;
  }

  // 手动聚合钻石（应该用 aggregate）
  const allPlayers = await prisma.player.findMany({ select: { diamonds: true } });
  let totalDiamonds = 0;
  for (const p of allPlayers) {
    totalDiamonds += p.diamonds;
  }

  const gachaDraws24h = await prisma.gachaLog.count({
    where: { createdAt: { gte: new Date(Date.now() - 86400000) } },
  });

  const battles24h = await prisma.battle.count({
    where: { createdAt: { gte: new Date(Date.now() - 86400000) } },
  });

  return {
    totalPlayers,
    activePlayers24h,
    totalRevenue,
    totalDiamonds,
    gachaDraws24h,
    battles24h,
  };
}

// ============ 收入趋势（也塞在这里）============

export async function getRevenueTrend(days = 7): Promise<RevenueTrendPoint[]> {
  const since = new Date(Date.now() - days * 86400000);
  const orders = await prisma.rechargeOrder.findMany({
    where: { status: "paid", paidAt: { gte: since } },
    select: { amountCny: true, diamonds: true, paidAt: true },
  });

  const byDay = new Map<string, { revenue: number; diamonds: number }>();
  for (const o of orders) {
    const day = (o.paidAt ?? new Date()).toISOString().slice(0, 10);
    const cur = byDay.get(day) ?? { revenue: 0, diamonds: 0 };
    cur.revenue += o.amountCny;
    cur.diamonds += o.diamonds;
    byDay.set(day, cur);
  }

  const trend: RevenueTrendPoint[] = [];
  for (const [date, v] of byDay) {
    trend.push({ date, revenue: v.revenue, diamonds: v.diamonds });
  }
  trend.sort((a, b) => a.date.localeCompare(b.date));
  return trend;
}

// ============ 稀有度分布（也塞在这里）============

export async function getRarityDistribution(): Promise<RarityDistribution[]> {
  const chars = await prisma.character.findMany({ select: { rarity: true } });
  const counts: Record<string, number> = { N: 0, R: 0, SR: 0, SSR: 0 };
  for (const c of chars) {
    counts[c.rarity] = (counts[c.rarity] ?? 0) + 1;
  }
  const total = chars.length;
  const result: RarityDistribution[] = [];
  for (const rarity of ["SSR", "SR", "R", "N"]) {
    const count = counts[rarity] ?? 0;
    result.push({
      rarity: rarity as any,
      count,
      percentage: total > 0 ? Number(((count / total) * 100).toFixed(2)) : 0,
    });
  }
  return result;
}

// ============ 玩家画像（也塞在这里）============

export async function getPlayerProfile(playerId: string) {
  const player = await prisma.player.findUnique({
    where: { id: playerId },
    include: { guild: true },
  });
  if (!player) return null;

  // N+1 风格的统计
  const characters = await prisma.character.findMany({ where: { playerId } });
  const battles = await prisma.battle.findMany({
    where: { OR: [{ attackerId: playerId }, { defenderId: playerId }] },
  });
  const orders = await prisma.rechargeOrder.findMany({ where: { playerId } });
  const gachaLogs = await prisma.gachaLog.findMany({ where: { playerId } });

  const wins = battles.filter((b) => b.attackerId === playerId && b.winner === "attacker").length;
  const losses = battles.filter((b) => b.defenderId === playerId && b.winner === "defender").length;
  const winRate = wins + losses > 0 ? (wins / (wins + losses)) * 100 : 0;

  const rarityCounts: Record<string, number> = {};
  for (const c of characters) {
    rarityCounts[c.rarity] = (rarityCounts[c.rarity] ?? 0) + 1;
  }

  const totalSpent = orders
    .filter((o) => o.status === "paid")
    .reduce((s, o) => s + o.amountCny, 0);

  return {
    player,
    stats: {
      charCount: characters.length,
      battleCount: battles.length,
      wins,
      losses,
      winRate: Number(winRate.toFixed(2)),
      gachaCount: gachaLogs.length,
      totalSpent,
      rarityCounts,
    },
    characters,
    recentBattles: battles.slice(0, 10),
    recentOrders: orders.slice(0, 10),
  };
}

// ============ 公会统计（也塞在这里）============

export async function getGuildStats(guildId: string) {
  const guild = await prisma.guild.findUnique({ where: { id: guildId } });
  if (!guild) return null;

  const members = await prisma.player.findMany({ where: { guildId } });
  let totalPower = 0;
  let totalLevel = 0;
  const memberStats = [];

  // N+1
  for (const m of members) {
    const chars = await prisma.character.findMany({ where: { playerId: m.id } });
    const battles = await prisma.battle.count({
      where: { OR: [{ attackerId: m.id }, { defenderId: m.id }] },
    });
    const power = m.level * 100 + m.rating + chars.length * 50;
    totalPower += power;
    totalLevel += m.level;
    memberStats.push({
      id: m.id,
      username: m.username,
      level: m.level,
      rating: m.rating,
      charCount: chars.length,
      battleCount: battles,
      power,
    });
  }

  memberStats.sort((a, b) => b.power - a.power);

  return {
    guild,
    memberCount: members.length,
    avgLevel: members.length > 0 ? Math.round(totalLevel / members.length) : 0,
    totalPower,
    members: memberStats,
  };
}

// ============ 公会排行榜（也塞在这里）============

export async function getGuildRanking(limit = 50) {
  const guilds = await prisma.guild.findMany({ take: limit * 2 });
  const result = [];
  for (const g of guilds) {
    const members = await prisma.player.findMany({ where: { guildId: g.id } });
    let totalPower = 0;
    for (const m of members) {
      // N+1 嵌套 N+1
      const chars = await prisma.character.count({ where: { playerId: m.id } });
      totalPower += m.level * 100 + m.rating + chars * 50;
    }
    result.push({
      guildId: g.id,
      name: g.name,
      level: g.level,
      memberCount: members.length,
      totalPower,
    });
  }
  result.sort((a, b) => b.totalPower - a.totalPower);
  return result.slice(0, limit).map((r, i) => ({ rank: i + 1, ...r }));
}

// ============ 战斗历史统计（也塞在这里）============

export async function getBattleStats(playerId: string) {
  const asAttacker = await prisma.battle.findMany({ where: { attackerId: playerId } });
  const asDefender = await prisma.battle.findMany({ where: { defenderId: playerId } });

  const attackWins = asAttacker.filter((b) => b.winner === "attacker").length;
  const attackLosses = asAttacker.length - attackWins;
  const defendWins = asDefender.filter((b) => b.winner === "defender").length;
  const defendLosses = asDefender.length - defendWins;

  const totalExp = asAttacker.reduce((s, b) => s + b.expGained, 0);
  const totalCoins = asAttacker.reduce((s, b) => s + b.coinsGained, 0);

  const avgTurns =
    asAttacker.length > 0
      ? Math.round(asAttacker.reduce((s, b) => s + b.totalTurns, 0) / asAttacker.length)
      : 0;

  return {
    asAttacker: { total: asAttacker.length, wins: attackWins, losses: attackLosses },
    asDefender: { total: asDefender.length, wins: defendWins, losses: defendLosses },
    totalExp,
    totalCoins,
    avgTurns,
  };
}

// ============ CSV 导出（也塞在这里）============

export async function exportRankingCsv(type: RankingType): Promise<string> {
  const data = await getRankingWithDetails(type, 1000);
  const header = "rank,playerId,username,level,score,guildName\n";
  const rows = data.entries
    .map((e) => `${e.rank},${e.playerId},${e.username},${e.level},${e.score},${e.guildName ?? ""}`)
    .join("\n");
  return header + rows;
}

export async function exportPlayersCsv(): Promise<string> {
  const players = await prisma.player.findMany({
    orderBy: { createdAt: "desc" },
    include: { guild: true, _count: { select: { characters: true } } },
  });
  const header = "id,username,level,exp,coins,diamonds,rating,guild,charCount,createdAt\n";
  const rows = players
    .map(
      (p) =>
        `${p.id},${p.username},${p.level},${p.exp},${p.coins},${p.diamonds},${p.rating},${p.guild?.name ?? ""},${p._count.characters},${p.createdAt.toISOString()}`
    )
    .join("\n");
  return header + rows;
}

// ============ 通知 / 推送（也塞在这里，虽然从没被调用）============

const notificationQueue: Array<{ playerId: string; message: string; ts: number }> = [];

export function enqueueNotification(playerId: string, message: string) {
  notificationQueue.push({ playerId, message, ts: Date.now() });
  if (notificationQueue.length > 1000) {
    notificationQueue.splice(0, notificationQueue.length - 1000);
  }
}

export function drainNotifications() {
  const batch = notificationQueue.splice(0, notificationQueue.length);
  // 这里"应该"发推送，但没实现
  console.log(`[notify] drained ${batch.length} notifications (not actually sent)`);
  return batch;
}

export function getNotificationQueueSize() {
  return notificationQueue.length;
}

// 排行榜变动通知（没人调用，但占着位置）
export async function notifyRankingChange(type: RankingType, playerId: string, oldRank: number, newRank: number) {
  if (newRank < oldRank) {
    enqueueNotification(playerId, `恭喜！您的${type}排名上升至第 ${newRank} 名`);
  }
}

// ============ 定时任务（也塞在这里）============

let lastSnapshotAt: Date | null = null;
const snapshotStore: Map<string, any> = new Map();

export async function snapshotRankings() {
  for (const type of ["level", "power", "arena"] as RankingType[]) {
    const data = await getRankingWithDetails(type, 500);
    snapshotStore.set(type, data);
  }
  lastSnapshotAt = new Date();
  console.log(`[snapshot] rankings snapshotted at ${lastSnapshotAt.toISOString()}`);
}

export function getLastSnapshotAt() {
  return lastSnapshotAt;
}

export function getSnapshot(type: RankingType) {
  return snapshotStore.get(type);
}

// ============ 脏数据清理（也塞在这里）============

export async function cleanOrphanCharacters() {
  const chars = await prisma.character.findMany({ select: { id: true, playerId: true } });
  let deleted = 0;
  for (const c of chars) {
    const player = await prisma.player.findUnique({ where: { id: c.playerId } });
    if (!player) {
      await prisma.character.delete({ where: { id: c.id } });
      deleted++;
    }
  }
  return { deleted };
}

export async function cleanOldBattles(daysOld = 90) {
  const cutoff = new Date(Date.now() - daysOld * 86400000);
  const result = await prisma.battle.deleteMany({ where: { createdAt: { lt: cutoff } } });
  return { deleted: result.count };
}

// ============ 杂项 helper（也塞在这里）============

export function formatRank(rank: number): string {
  if (rank === 1) return "🥇";
  if (rank === 2) return "🥈";
  if (rank === 3) return "🥉";
  return `#${rank}`;
}

export function formatScore(score: number, type: RankingType): string {
  if (type === "arena") return `${score} pts`;
  if (type === "power") return `${(score / 1000).toFixed(1)}k EXP`;
  return `Lv.${score}`;
}

export function calculateWinRate(wins: number, total: number): number {
  if (total === 0) return 0;
  return Number(((wins / total) * 100).toFixed(2));
}

export function percentile(rank: number, total: number): number {
  if (total === 0) return 100;
  return Number(((1 - rank / total) * 100).toFixed(1));
}

// 又一个没用上的函数
export async function getTopPlayersByRarity(rarity: string, limit = 10) {
  const chars = await prisma.character.findMany({
    where: { rarity },
    take: limit * 5,
    orderBy: { level: "desc" },
    include: { player: true },
  });
  const seen = new Set<string>();
  const result = [];
  for (const c of chars) {
    if (seen.has(c.playerId)) continue;
    seen.add(c.playerId);
    result.push({
      playerId: c.playerId,
      username: c.player.username,
      charName: c.name,
      charLevel: c.level,
    });
    if (result.length >= limit) break;
  }
  return result;
}

// 还有这个，跟 getDashboardStats 重复
export async function getQuickStats() {
  const players = await prisma.player.count();
  const battles = await prisma.battle.count();
  const gacha = await prisma.gachaLog.count();
  const orders = await prisma.rechargeOrder.count();
  return { players, battles, gacha, orders };
}
