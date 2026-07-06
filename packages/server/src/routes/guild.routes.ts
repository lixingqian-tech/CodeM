import { Router } from "express";
import { prisma } from "../lib/prisma.js";

export const guildRouter = Router();

// GET /api/guilds
guildRouter.get("/", async (_req, res) => {
  const guilds = await prisma.guild.findMany({
    include: {
      members: { select: { id: true, username: true, level: true, rating: true } },
    },
  });
  const withStats = guilds.map((g) => ({
    ...g,
    memberCount: g.members.length,
    totalPower: g.members.reduce((sum, m) => sum + m.level * 100 + m.rating, 0),
  }));
  res.json(withStats);
});

// GET /api/guilds/:id
guildRouter.get("/:id", async (req, res) => {
  const guild = await prisma.guild.findUnique({
    where: { id: req.params.id },
    include: {
      members: {
        select: {
          id: true,
          username: true,
          level: true,
          rating: true,
          exp: true,
        },
      },
    },
  });
  if (!guild) return res.status(404).json({ error: "Guild not found" });
  res.json(guild);
});

// POST /api/guilds — 创建公会
guildRouter.post("/", async (req, res) => {
  const { name, leaderId } = req.body;
  if (!name || !leaderId) return res.status(400).json({ error: "name, leaderId required" });
  const existing = await prisma.guild.findUnique({ where: { name } });
  if (existing) return res.status(409).json({ error: "Guild name taken" });
  const guild = await prisma.guild.create({
    data: { name, leaderId },
  });
  await prisma.player.update({
    where: { id: leaderId },
    data: { guildId: guild.id },
  });
  res.status(201).json(guild);
});

// POST /api/guilds/:id/join — 加入公会
guildRouter.post("/:id/join", async (req, res) => {
  const { playerId } = req.body;
  const guild = await prisma.guild.findUnique({
    where: { id: req.params.id },
    include: { members: true },
  });
  if (!guild) return res.status(404).json({ error: "Guild not found" });
  if (guild.members.length >= guild.maxMembers) {
    return res.status(400).json({ error: "Guild full" });
  }
  await prisma.player.update({
    where: { id: playerId },
    data: { guildId: guild.id },
  });
  res.json({ ok: true });
});

// GET /api/guilds/:id/members
guildRouter.get("/:id/members", async (req, res) => {
  const members = await prisma.player.findMany({
    where: { guildId: req.params.id },
    select: {
      id: true,
      username: true,
      level: true,
      rating: true,
      exp: true,
    },
  });
  res.json(members);
});
