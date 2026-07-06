import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { drawGacha } from "../services/gacha.service.js";

export const gachaRouter = Router();

// GET /api/gacha/pools
gachaRouter.get("/pools", async (_req, res) => {
  const pools = await prisma.gachaPool.findMany();
  res.json(pools);
});

// GET /api/gacha/pools/:id
gachaRouter.get("/pools/:id", async (req, res) => {
  const pool = await prisma.gachaPool.findUnique({ where: { id: req.params.id } });
  if (!pool) return res.status(404).json({ error: "Pool not found" });
  res.json(pool);
});

// POST /api/gacha/draw  — 抽卡
gachaRouter.post("/draw", async (req, res) => {
  const { playerId, poolId, count } = req.body;
  if (!playerId || !poolId) return res.status(400).json({ error: "playerId, poolId required" });
  const drawCount = (count === 10 ? 10 : 1) as 1 | 10;
  try {
    const result = await drawGacha(playerId, poolId, drawCount);
    res.json(result);
  } catch (e) {
    res.status(400).json({ error: (e as Error).message });
  }
});

// GET /api/gacha/logs/:playerId — 抽卡历史
gachaRouter.get("/logs/:playerId", async (req, res) => {
  const logs = await prisma.gachaLog.findMany({
    where: { playerId: req.params.playerId },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  res.json(logs);
});
