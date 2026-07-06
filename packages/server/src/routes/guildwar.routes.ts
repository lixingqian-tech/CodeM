import { Router } from "express";
import { prisma } from "../lib/prisma.js";

// ⚠️ 公会战路由 — 半成品骨架
// 当前只实现了"报名"和"查看赛季"，战斗结算/匹配/奖励发放均未实现。
// 这是 demo/feature-guild-war 的预埋点：留给演示时让 CodeM 补全。
export const guildWarRouter = Router();

// GET /api/guild-war/seasons — 查看赛季列表
guildWarRouter.get("/seasons", async (_req, res) => {
  const seasons = await prisma.guildWarSeason.findMany({
    orderBy: { createdAt: "desc" },
  });
  res.json(seasons);
});

// GET /api/guild-war/seasons/:id — 赛季详情（含报名公会和赛程）
guildWarRouter.get("/seasons/:id", async (req, res) => {
  const season = await prisma.guildWarSeason.findUnique({
    where: { id: req.params.id },
    include: {
      signups: { include: { guild: true } },
      matches: {
        include: { attackerGuild: true, defenderGuild: true },
        orderBy: { round: "asc" },
      },
    },
  });
  if (!season) return res.status(404).json({ error: "Season not found" });
  res.json(season);
});

// POST /api/guild-war/seasons — 创建赛季
guildWarRouter.post("/seasons", async (req, res) => {
  const { name, startsAt, endsAt } = req.body;
  if (!name || !startsAt || !endsAt) {
    return res.status(400).json({ error: "name, startsAt, endsAt required" });
  }
  const season = await prisma.guildWarSeason.create({
    data: { name, startsAt: new Date(startsAt), endsAt: new Date(endsAt) },
  });
  res.status(201).json(season);
});

// POST /api/guild-war/seasons/:id/signup — 公会报名
guildWarRouter.post("/seasons/:id/signup", async (req, res) => {
  const { guildId } = req.body;
  if (!guildId) return res.status(400).json({ error: "guildId required" });

  const season = await prisma.guildWarSeason.findUnique({ where: { id: req.params.id } });
  if (!season) return res.status(404).json({ error: "Season not found" });
  if (season.status !== "pending" && season.status !== "active") {
    return res.status(400).json({ error: `Season is ${season.status}, cannot signup` });
  }

  try {
    const signup = await prisma.guildWarSignup.create({
      data: { seasonId: season.id, guildId },
    });
    res.status(201).json(signup);
  } catch (e) {
    res.status(409).json({ error: "Already signed up" });
  }
});

// GET /api/guild-war/seasons/:id/bracket — 查看对阵表
// ⚠️ TODO: 匹配逻辑未实现，当前只返回已有 match 记录
guildWarRouter.get("/seasons/:id/bracket", async (req, res) => {
  const matches = await prisma.guildWarMatch.findMany({
    where: { seasonId: req.params.id },
    include: { attackerGuild: true, defenderGuild: true },
    orderBy: { round: "asc" },
  });
  res.json(matches);
});

// POST /api/guild-war/seasons/:id/generate-bracket — 生成对阵
// ⚠️ TODO: 未实现。留给演示补全：
//   - 读取所有报名公会
//   - 按 seed 排序
//   - 生成单败淘汰赛对阵（第 1 vs 最后 1，第 2 vs 倒数 2...）
//   - 写入 GuildWarMatch 记录
guildWarRouter.post("/seasons/:id/generate-bracket", async (req, res) => {
  res.status(501).json({
    error: "Not implemented",
    message: "对阵生成逻辑未实现 — 等待 CodeM 补全",
    hint: "需要：读取报名 → 按 seed 排序 → 单败淘汰配对 → 写入 GuildWarMatch",
  });
});

// POST /api/guild-war/matches/:id/resolve — 结算一场比赛
// ⚠️ TODO: 未实现。留给演示补全：
//   - 从双方公会各选 N 个代表角色
//   - 跑战斗模拟（可复用 battle.service）
//   - 计算总积分，判定胜方
//   - 更新 match.status = finished, 记录 winner/score
//   - 推进下一轮对阵
guildWarRouter.post("/matches/:id/resolve", async (req, res) => {
  res.status(501).json({
    error: "Not implemented",
    message: "战斗结算逻辑未实现 — 等待 CodeM 补全",
    hint: "需要：选代表 → 战斗模拟 → 计算积分 → 更新 match → 推进下一轮",
  });
});

// GET /api/guild-war/leaderboard/:seasonId — 赛季排行
// ⚠️ TODO: 未实现
guildWarRouter.get("/leaderboard/:seasonId", async (req, res) => {
  res.status(501).json({
    error: "Not implemented",
    message: "赛季排行榜未实现 — 等待 CodeM 补全",
  });
});
