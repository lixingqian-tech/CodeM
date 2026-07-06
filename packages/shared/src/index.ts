// 共享类型定义 — 跨前后端复用

// ============ 玩家账号 ============
export interface Player {
  id: string;
  username: string;
  level: number;
  exp: number;
  coins: number;
  diamonds: number; // 钻石（付费货币）
  createdAt: string;
  updatedAt: string;
}

// ============ 角色背包 ============
export type Rarity = "N" | "R" | "SR" | "SSR";

export interface Character {
  id: string;
  playerId: string;
  templateId: string;
  name: string;
  rarity: Rarity;
  level: number;
  attack: number;
  defense: number;
  hp: number;
  critRate: number; // 暴击率 0~1
  critDamage: number; // 暴击伤害倍率
  obtainedAt: string;
}

// ============ 抽卡 ============
export interface GachaPool {
  id: string;
  name: string;
  costPerDraw: number; // 钻石
  currency: "diamond" | "coin";
  rates: Record<Rarity, number>; // 各稀有度概率
  bannerEndsAt: string;
}

export interface GachaResult {
  drawId: string;
  playerId: string;
  character: Character;
  isNew: boolean;
  pityCounter: number;
  guaranteedNext: boolean;
}

export interface DrawRequest {
  poolId: string;
  count: 1 | 10;
}

// ============ 战斗 ============
export interface BattleRequest {
  attackerId: string; // character id
  defenderId: string; // character id (PvP) or stage id (PvE)
  type: "pvp" | "pve";
}

export interface BattleLogEntry {
  turn: number;
  actor: "attacker" | "defender";
  action: "attack" | "skill" | "crit";
  damage: number;
  description: string;
}

export interface BattleResult {
  battleId: string;
  winner: "attacker" | "defender";
  totalTurns: number;
  logs: BattleLogEntry[];
  expGained: number;
  coinsGained: number;
  ratingChange?: { attacker: number; defender: number };
}

// ============ 排行榜 ============
export type RankingType = "level" | "power" | "arena";

export interface RankingEntry {
  rank: number;
  playerId: string;
  username: string;
  level: number;
  score: number; // 综合战力或积分
  guildName?: string;
}

export interface RankingResponse {
  type: RankingType;
  total: number;
  updatedAt: string;
  entries: RankingEntry[];
}

// ============ 公会 ============
export interface Guild {
  id: string;
  name: string;
  leaderId: string;
  level: number;
  memberCount: number;
  maxMembers: number;
  totalPower: number;
  createdAt: string;
}

export interface GuildMember {
  playerId: string;
  username: string;
  level: number;
  role: "leader" | "officer" | "member";
  contribution: number;
  joinedAt: string;
}

// ============ 充值订单 ============
export type OrderStatus = "pending" | "paid" | "failed" | "refunded";

export interface RechargeOrder {
  id: string;
  playerId: string;
  productId: string;
  amountCny: number; // 人民币分
  diamonds: number; // 获得钻石
  status: OrderStatus;
  createdAt: string;
  paidAt: string | null;
}

// ============ 公会战（Guild War）— 半成品骨架 ============
export type GuildWarSeasonStatus = "pending" | "active" | "ended";
export type GuildWarMatchStatus = "pending" | "ongoing" | "finished";

export interface GuildWarSeason {
  id: string;
  name: string;
  status: GuildWarSeasonStatus;
  startsAt: string;
  endsAt: string;
  createdAt: string;
}

export interface GuildWarSignup {
  id: string;
  seasonId: string;
  guildId: string;
  seed: number;
  createdAt: string;
}

export interface GuildWarMatch {
  id: string;
  seasonId: string;
  round: number;
  attackerGuildId: string;
  defenderGuildId: string;
  status: GuildWarMatchStatus;
  scheduledAt: string;
  finishedAt: string | null;
}

// ============ 通用 API 响应 ============
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  code?: string;
}

// ============ Admin 仪表盘聚合 ============
export interface DashboardStats {
  totalPlayers: number;
  activePlayers24h: number;
  totalRevenue: number; // 分
  totalDiamonds: number;
  gachaDraws24h: number;
  battles24h: number;
}

export interface RevenueTrendPoint {
  date: string;
  revenue: number;
  diamonds: number;
}

export interface RarityDistribution {
  rarity: Rarity;
  count: number;
  percentage: number;
}
