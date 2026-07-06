import { prisma } from "../lib/prisma.js";
import type { RankingEntry, RankingResponse, RankingType } from "@codem/shared";

// 排行榜服务 —— main 分支为干净版本（带基础缓存，但查询较直接）
const cache = new Map<string, { data: RankingEntry[]; updatedAt: Date }>();
const CACHE_TTL_MS = 60_000; // 1 分钟

export async function getRanking(type: RankingType, limit = 100): Promise<RankingResponse> {
  const cached = cache.get(type);
  if (cached && Date.now() - cached.updatedAt.getTime() < CACHE_TTL_MS) {
    return {
      type,
      total: cached.data.length,
      updatedAt: cached.updatedAt.toISOString(),
      entries: cached.data.slice(0, limit),
    };
  }

  const orderBy = type === "level" ? { level: "desc" as const } : type === "arena" ? { rating: "desc" as const } : { exp: "desc" as const };

  const players = await prisma.player.findMany({
    orderBy,
    take: limit,
    include: { guild: true },
  });

  const entries: RankingEntry[] = players.map((p, i) => ({
    rank: i + 1,
    playerId: p.id,
    username: p.username,
    level: p.level,
    score: type === "arena" ? p.rating : type === "power" ? p.exp : p.level,
    guildName: p.guild?.name,
  }));

  cache.set(type, { data: entries, updatedAt: new Date() });

  return {
    type,
    total: entries.length,
    updatedAt: new Date().toISOString(),
    entries,
  };
}
