// 前端 API 封装
const BASE = "/api";

async function fetchJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${url}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error ?? `HTTP ${res.status}`);
  }
  return res.json();
}

export const api = {
  // Players
  getPlayers: () => fetchJson<any[]>("/players"),
  getPlayer: (id: string) => fetchJson<any>(`/players/${id}`),
  getPlayerChars: (id: string) => fetchJson<any[]>(`/players/${id}/characters`),
  createPlayer: (username: string) =>
    fetchJson<any>("/players", { method: "POST", body: JSON.stringify({ username }) }),

  // Gacha
  getPools: () => fetchJson<any[]>("/gacha/pools"),
  draw: (playerId: string, poolId: string, count: 1 | 10) =>
    fetchJson<any>("/gacha/draw", { method: "POST", body: JSON.stringify({ playerId, poolId, count }) }),
  getGachaLogs: (playerId: string) => fetchJson<any[]>(`/gacha/logs/${playerId}`),

  // Battle
  battle: (attackerCharId: string, defenderCharId: string, type: string) =>
    fetchJson<any>("/battle", { method: "POST", body: JSON.stringify({ attackerCharId, defenderCharId, type }) }),
  getBattleHistory: (playerId: string) => fetchJson<any[]>(`/battle/player/${playerId}`),

  // Ranking
  getRanking: (type: string, limit = 100) => fetchJson<any>(`/ranking/${type}?limit=${limit}`),

  // Guilds
  getGuilds: () => fetchJson<any[]>("/guilds"),
  getGuild: (id: string) => fetchJson<any>(`/guilds/${id}`),
  createGuild: (name: string, leaderId: string) =>
    fetchJson<any>("/guilds", { method: "POST", body: JSON.stringify({ name, leaderId }) }),
  joinGuild: (guildId: string, playerId: string) =>
    fetchJson<any>(`/guilds/${guildId}/join`, { method: "POST", body: JSON.stringify({ playerId }) }),

  // Recharge
  getProducts: () => fetchJson<any[]>("/recharge/products"),
  createOrder: (playerId: string, productId: string) =>
    fetchJson<any>("/recharge/order", { method: "POST", body: JSON.stringify({ playerId, productId }) }),
  payOrder: (orderId: string) =>
    fetchJson<any>(`/recharge/order/${orderId}/pay`, { method: "POST" }),
  getOrders: (playerId: string) => fetchJson<any[]>(`/recharge/orders/${playerId}`),

  // Admin
  getStats: () => fetchJson<any>("/admin/stats"),
  getRevenueTrend: (days = 7) => fetchJson<any[]>(`/admin/revenue-trend?days=${days}`),
  getRarityDist: () => fetchJson<any[]>("/admin/rarity-distribution"),
  getAdminPlayers: (page = 1, pageSize = 20) =>
    fetchJson<any>(`/admin/players?page=${page}&pageSize=${pageSize}`),
};
