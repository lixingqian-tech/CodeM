import { Router } from "express";
import { prisma } from "../lib/prisma.js";

export const rechargeRouter = Router();

// GET /api/recharge/products
rechargeRouter.get("/products", async (_req, res) => {
  const products = await prisma.rechargeProduct.findMany({ where: { active: true } });
  res.json(products);
});

// POST /api/recharge/order — 创建充值订单
rechargeRouter.post("/order", async (req, res) => {
  const { playerId, productId } = req.body;
  if (!playerId || !productId) return res.status(400).json({ error: "playerId, productId required" });
  const product = await prisma.rechargeProduct.findUnique({ where: { id: productId } });
  if (!product) return res.status(404).json({ error: "Product not found" });

  const order = await prisma.rechargeOrder.create({
    data: {
      playerId,
      productId,
      amountCny: product.amountCny,
      diamonds: product.diamonds + product.bonus,
      status: "pending",
    },
  });
  res.status(201).json(order);
});

// POST /api/recharge/order/:id/pay — 模拟支付回调
rechargeRouter.post("/order/:id/pay", async (req, res) => {
  const order = await prisma.rechargeOrder.findUnique({ where: { id: req.params.id } });
  if (!order) return res.status(404).json({ error: "Order not found" });
  if (order.status !== "pending") return res.status(400).json({ error: `Order already ${order.status}` });

  const updated = await prisma.rechargeOrder.update({
    where: { id: order.id },
    data: { status: "paid", paidAt: new Date() },
  });

  // 发放钻石
  await prisma.player.update({
    where: { id: order.playerId },
    data: { diamonds: { increment: order.diamonds } },
  });

  res.json({ ok: true, order: updated });
});

// GET /api/recharge/orders/:playerId — 玩家订单历史
rechargeRouter.get("/orders/:playerId", async (req, res) => {
  const orders = await prisma.rechargeOrder.findMany({
    where: { playerId: req.params.playerId },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  res.json(orders);
});
