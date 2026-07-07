import { useState, useEffect, useCallback } from "react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell,
  BarChart, Bar,
} from "recharts";
import { api } from "../api.js";

// Admin 数据可视化仪表盘 — demo/feature-admin-dashboard-fixed
// 统计卡片 + 收入趋势(双线) + 稀有度分布(饼图) + 稀有度数量(柱图) + 玩家分页表格
interface Stats {
  totalPlayers: number;
  activePlayers24h: number;
  totalRevenue: number; // 分
  totalDiamonds: number;
  gachaDraws24h: number;
  battles24h: number;
}
interface RevenuePoint {
  date: string;
  revenue: number; // 元
  diamonds: number;
}
interface RarityItem {
  rarity: string;
  count: number;
  percentage: number;
}
interface PlayersPage {
  data: any[];
  total: number;
  page: number;
  pageSize: number;
}

const RARITY_COLORS: Record<string, string> = {
  SSR: "#ff4d6d",
  SR: "#c77dff",
  R: "#4dabff",
  N: "#8a85a0",
};
const RARITY_ORDER = ["SSR", "SR", "R", "N"];

function StatCard({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="card" style={{ padding: 16 }}>
      <div style={{ color: "var(--text-dim)", fontSize: 13, marginBottom: 6 }}>{label}</div>
      <div style={{ fontSize: 26, fontWeight: 700 }}>{value}</div>
      {hint && <div style={{ color: "var(--text-dim)", fontSize: 12, marginTop: 4 }}>{hint}</div>}
    </div>
  );
}

export default function AdminPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [revenueTrend, setRevenueTrend] = useState<RevenuePoint[]>([]);
  const [rarityDist, setRarityDist] = useState<RarityItem[]>([]);
  const [players, setPlayers] = useState<PlayersPage | null>(null);
  const [page, setPage] = useState(1);
  const [days, setDays] = useState(7);

  // 初始加载：stats + rarity + players
  useEffect(() => {
    Promise.all([api.getStats(), api.getRarityDist(), api.getAdminPlayers(1)])
      .then(([s, r, p]) => {
        setStats(s as Stats);
        setRarityDist(sortRarity(r as RarityItem[]));
        setPlayers(p as PlayersPage);
      })
      .catch((e) => console.error("Admin load error:", e));
  }, []);

  // 收入趋势随 days 变化重新加载
  useEffect(() => {
    api.getRevenueTrend(days)
      .then((raw) => setRevenueTrend((raw as RawRevenuePoint[]).map((v) => ({ date: v.date, revenue: v.revenue / 100, diamonds: v.diamonds }))))
      .catch((e) => console.error("Revenue trend error:", e));
  }, [days]);

  const loadPage = useCallback(async (p: number) => {
    setPage(p);
    setPlayers((await api.getAdminPlayers(p)) as PlayersPage);
  }, []);

  if (!stats) return <div className="loading">加载中…</div>;

  const revenueYuan = (stats.totalRevenue / 100).toFixed(2);
  const totalPages = players ? Math.ceil(players.total / players.pageSize) : 1;

  return (
    <div>
      <h1 className="page-title">Admin 仪表盘</h1>

      {/* 统计卡片 */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 12, marginBottom: 20 }}>
        <StatCard label="总玩家数" value={stats.totalPlayers} />
        <StatCard label="24h 活跃" value={stats.activePlayers24h} />
        <StatCard label="总收入" value={`¥${revenueYuan}`} hint={`${stats.totalRevenue} 分`} />
        <StatCard label="流通钻石" value={stats.totalDiamonds} />
        <StatCard label="24h 抽卡" value={stats.gachaDraws24h} />
        <StatCard label="24h 战斗" value={stats.battles24h} />
      </div>

      {/* 收入趋势 */}
      <div className="card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <div className="card-title">收入 & 钻石趋势</div>
          <div style={{ display: "flex", gap: 6 }}>
            {[7, 14, 30].map((d) => (
              <button
                key={d}
                className="btn btn-secondary"
                style={days === d ? { background: "var(--gold)", color: "#000", borderColor: "var(--gold)" } : {}}
                onClick={() => setDays(d)}
              >
                {d} 天
              </button>
            ))}
          </div>
        </div>
        {revenueTrend.length === 0 ? (
          <div style={{ color: "var(--text-dim)", padding: 40, textAlign: "center" }}>该区间暂无充值记录</div>
        ) : (
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={revenueTrend} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="date" stroke="var(--text-dim)" fontSize={12} />
              <YAxis yAxisId="left" stroke="#4dabff" fontSize={12} />
              <YAxis yAxisId="right" orientation="right" stroke="#c77dff" fontSize={12} />
              <Tooltip
                contentStyle={{ background: "var(--bg-elevated)", border: "1px solid var(--border)", borderRadius: 8 }}
              />
              <Legend />
              <Line yAxisId="left" type="monotone" dataKey="revenue" stroke="#4dabff" strokeWidth={2} name="收入(元)" dot={{ r: 3 }} />
              <Line yAxisId="right" type="monotone" dataKey="diamonds" stroke="#c77dff" strokeWidth={2} name="钻石" dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* 稀有度分布：饼图 + 柱图 */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 20 }}>
        <div className="card">
          <div className="card-title">稀有度分布（占比）</div>
          {rarityDist.length === 0 ? (
            <div style={{ color: "var(--text-dim)", padding: 40, textAlign: "center" }}>暂无角色数据</div>
          ) : (
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={rarityDist}
                  dataKey="count"
                  nameKey="rarity"
                  cx="50%"
                  cy="50%"
                  outerRadius={100}
                  label={(entry: any) => `${entry.rarity} ${entry.percentage}%`}
                >
                  {rarityDist.map((entry) => (
                    <Cell key={entry.rarity} fill={RARITY_COLORS[entry.rarity] ?? "#8a85a0"} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ background: "var(--bg-elevated)", border: "1px solid var(--border)", borderRadius: 8 }}
                />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="card">
          <div className="card-title">稀有度数量</div>
          {rarityDist.length === 0 ? (
            <div style={{ color: "var(--text-dim)", padding: 40, textAlign: "center" }}>暂无角色数据</div>
          ) : (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={rarityDist} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="rarity" stroke="var(--text-dim)" fontSize={12} />
                <YAxis stroke="var(--text-dim)" fontSize={12} />
                <Tooltip
                  contentStyle={{ background: "var(--bg-elevated)", border: "1px solid var(--border)", borderRadius: 8 }}
                />
                <Bar dataKey="count" name="数量" radius={[4, 4, 0, 0]}>
                  {rarityDist.map((entry) => (
                    <Cell key={entry.rarity} fill={RARITY_COLORS[entry.rarity] ?? "#8a85a0"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* 玩家管理表格 */}
      {players && (
        <div className="card" style={{ marginTop: 20 }}>
          <div className="card-title">玩家列表（第 {page} / {totalPages} 页，共 {players.total} 人）</div>
          <table>
            <thead>
              <tr>
                <th>用户名</th><th>等级</th><th>钻石</th><th>金币</th><th>积分</th><th>公会</th><th>角色数</th>
              </tr>
            </thead>
            <tbody>
              {players.data.map((p: any) => (
                <tr key={p.id}>
                  <td>{p.username}</td>
                  <td>{p.level}</td>
                  <td>{p.diamonds}</td>
                  <td>{p.coins}</td>
                  <td>{p.rating}</td>
                  <td>{p.guild?.name ?? "—"}</td>
                  <td>{p._count.characters}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div style={{ marginTop: 12, display: "flex", gap: 8 }}>
            <button className="btn btn-secondary" disabled={page <= 1} onClick={() => loadPage(page - 1)}>上一页</button>
            <button className="btn btn-secondary" disabled={page * players.pageSize >= players.total} onClick={() => loadPage(page + 1)}>下一页</button>
          </div>
        </div>
      )}
    </div>
  );
}

interface RawRevenuePoint {
  date: string;
  revenue: number; // 分
  diamonds: number;
}

// 按 SSR > SR > R > N 固定顺序排列，缺失的补 0
function sortRarity(raw: RarityItem[]): RarityItem[] {
  const map = new Map(raw.map((r) => [r.rarity, r]));
  const total = raw.reduce((s, r) => s + r.count, 0);
  return RARITY_ORDER.map((rarity) => {
    const found = map.get(rarity);
    const count = found?.count ?? 0;
    return {
      rarity,
      count,
      percentage: total > 0 ? Number(((count / total) * 100).toFixed(2)) : 0,
    };
  });
}
