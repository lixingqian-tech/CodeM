import { Router } from "express";
import { getRanking } from "../services/ranking.service.js";

export const rankingRouter = Router();

// GET /api/ranking/:type?type=level|power|arena&limit=100
rankingRouter.get("/:type", async (req, res) => {
  const type = (["level", "power", "arena"].includes(req.params.type)
    ? req.params.type
    : "level") as "level" | "power" | "arena";
  const limit = Math.min(parseInt(String(req.query.limit)) || 100, 500);
  const result = await getRanking(type, limit);
  res.json(result);
});
