import { Router } from "express";
import { prisma } from "../lib/prisma.js";

export const adminRouter = Router();

// GET /api/admin/stats — 仪表盘聚合数据
adminRouter.get("/stats", async (_req, res) => {
  const [totalPlayers, totalRevenueAgg, totalDiamondsAgg, gacha24h, battles24h, active24h] =
    await Promise.all([
      prisma.player.count(),
      prisma.rechargeOrder.aggregate({ _sum: { amountCny: true }, where: { status: "paid" } }),
      prisma.player.aggregate({ _sum: { diamonds: true } }),
      prisma.gachaLog.count({
        where: { createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } },
      }),
      prisma.battle.count({
        where: { createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } },
      }),
      prisma.player.count({
        where: { updatedAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } },
      }),
    ]);

  res.json({
    totalPlayers,
    activePlayers24h: active24h,
    totalRevenue: totalRevenueAgg._sum.amountCny ?? 0,
    totalDiamonds: totalDiamondsAgg._sum.diamonds ?? 0,
    gachaDraws24h: gacha24h,
    battles24h: battles24h,
  });
});

// GET /api/admin/revenue-trend?days=7 — 收入趋势
adminRouter.get("/revenue-trend", async (req, res) => {
  const days = Math.min(parseInt(String(req.query.days)) || 7, 90);
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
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

  const trend = Array.from(byDay.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, v]) => ({ date, ...v }));

  res.json(trend);
});

// GET /api/admin/rarity-distribution — 角色稀有度分布
adminRouter.get("/rarity-distribution", async (_req, res) => {
  const chars = await prisma.character.groupBy({
    by: ["rarity"],
    _count: { _all: true },
  });
  const total = chars.reduce((s, c) => s + c._count._all, 0);
  const dist = chars.map((c) => ({
    rarity: c.rarity,
    count: c._count._all,
    percentage: total > 0 ? Number(((c._count._all / total) * 100).toFixed(2)) : 0,
  }));
  res.json(dist);
});

// GET /api/admin/players — 玩家列表（带分页）
adminRouter.get("/players", async (req, res) => {
  const page = Math.max(parseInt(String(req.query.page)) || 1, 1);
  const pageSize = Math.min(parseInt(String(req.query.pageSize)) || 20, 100);
  const [players, total] = await Promise.all([
    prisma.player.findMany({
      skip: (page - 1) * pageSize,
      take: pageSize,
      orderBy: { createdAt: "desc" },
      include: { guild: true, _count: { select: { characters: true, orders: true } } },
    }),
    prisma.player.count(),
  ]);
  res.json({ data: players, total, page, pageSize });
});
