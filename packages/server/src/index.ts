import { createApp } from "./app.js";
import { prisma } from "./lib/prisma.js";

const PORT = parseInt(process.env.PORT ?? "3001");

async function main() {
  // 确保数据库连接
  await prisma.$connect();

  const app = createApp();

  app.listen(PORT, () => {
    console.log(`🚀 Server running at http://localhost:${PORT}`);
    console.log(`   Health: http://localhost:${PORT}/health`);
    console.log(`   API:    http://localhost:${PORT}/api`);
  });
}

main().catch((e) => {
  console.error("Failed to start server:", e);
  process.exit(1);
});
