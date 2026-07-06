import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { executeBattle } from "../services/battle.service.js";

export const battleRouter = Router();

// POST /api/battle — 发起战斗
battleRouter.post("/", async (req, res) => {
  const { attackerCharId, defenderCharId, type } = req.body;
  if (!attackerCharId || !defenderCharId) {
    return res.status(400).json({ error: "attackerCharId, defenderCharId required" });
  }
  try {
    const result = await executeBattle(attackerCharId, defenderCharId, type === "pve" ? "pve" : "pvp");
    res.json(result);
  } catch (e) {
    res.status(400).json({ error: (e as Error).message });
  }
});

// GET /api/battle/:id — 战斗详情
battleRouter.get("/:id", async (req, res) => {
  const battle = await prisma.battle.findUnique({ where: { id: req.params.id } });
  if (!battle) return res.status(404).json({ error: "Battle not found" });
  res.json({ ...battle, logs: JSON.parse(battle.logJson) });
});

// GET /api/battle/player/:playerId — 玩家战斗历史
battleRouter.get("/player/:playerId", async (req, res) => {
  const battles = await prisma.battle.findMany({
    where: {
      OR: [
        { attackerId: req.params.playerId },
        { defenderId: req.params.playerId },
      ],
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  res.json(battles);
});
