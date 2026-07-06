import express from "express";
import cors from "cors";
import morgan from "morgan";
import { playerRouter } from "./routes/player.routes.js";
import { gachaRouter } from "./routes/gacha.routes.js";
import { battleRouter } from "./routes/battle.routes.js";
import { rankingRouter } from "./routes/ranking.routes.js";
import { guildRouter } from "./routes/guild.routes.js";
import { guildWarRouter } from "./routes/guildwar.routes.js";
import { rechargeRouter } from "./routes/recharge.routes.js";
import { adminRouter } from "./routes/admin.routes.js";

export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json());
  app.use(morgan("dev"));

  // 健康检查
  app.get("/health", (_req, res) => res.json({ ok: true, ts: Date.now() }));

  // 业务路由
  app.use("/api/players", playerRouter);
  app.use("/api/gacha", gachaRouter);
  app.use("/api/battle", battleRouter);
  app.use("/api/ranking", rankingRouter);
  app.use("/api/guilds", guildRouter);
  app.use("/api/guild-war", guildWarRouter);
  app.use("/api/recharge", rechargeRouter);
  app.use("/api/admin", adminRouter);

  // 404
  app.use((_req, res) => res.status(404).json({ error: "Not found" }));

  // 错误处理
  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error(err);
    res.status(500).json({ error: "Internal server error", message: err.message });
  });

  return app;
}
