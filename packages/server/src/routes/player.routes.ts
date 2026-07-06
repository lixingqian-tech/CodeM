import { Router } from "express";
import { prisma } from "../lib/prisma.js";

export const playerRouter = Router();

// GET /api/players
playerRouter.get("/", async (_req, res) => {
  const players = await prisma.player.findMany({ include: { guild: true } });
  res.json(players);
});

// GET /api/players/:id
playerRouter.get("/:id", async (req, res) => {
  const player = await prisma.player.findUnique({
    where: { id: req.params.id },
    include: { characters: true, guild: true },
  });
  if (!player) return res.status(404).json({ error: "Player not found" });
  res.json(player);
});

// POST /api/players
playerRouter.post("/", async (req, res) => {
  const { username } = req.body;
  if (!username) return res.status(400).json({ error: "username required" });
  const player = await prisma.player.create({ data: { username } });
  res.status(201).json(player);
});

// GET /api/players/:id/characters — 背包
playerRouter.get("/:id/characters", async (req, res) => {
  const chars = await prisma.character.findMany({
    where: { playerId: req.params.id },
    orderBy: { obtainedAt: "desc" },
  });
  res.json(chars);
});
