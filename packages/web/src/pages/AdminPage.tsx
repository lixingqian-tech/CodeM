import { useState, useEffect } from "react";
import { api } from "../api.js";
import { BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from "recharts";

const RARITY_COLORS: Record<string, string> = { SSR: "#ff4d6d", SR: "#c77dff", R: "#4dabff", N: "#8a85a0" };

export default function AdminPage() {
  const [stats, setStats] = useState<any | null>(null);
  const [trend, setTrend] = useState<any[]>([]);
  const [rarity, setRarity] = useState<any[]>([]);
  const [players, setPlayers] = useState<any | null>(null);
  const [page, setPage] = useState(1);
  const [days, setDays] = useState(7);

  useEffect(() => {
    Promise.all([api.getStats(), api.getRevenueTrend(days), api.getRarityDist(), api.getAdminPlayers(1)]).then(
      ([s, t, r, p]) => {
        setStats(s);
        setTrend(t);
        setRarity(r);
        setPlayers(p);
      }
    );
  }, []);

  const refreshTrend = async (d: number) => {
    setDays(d);
    setTrend(await api.getRevenueTrend(d));
  };

  const loadPage = async (p: number) => {
    setPage(p);
    setPlayers(await api.getAdminPlayers(p));
  };

  if (!stats) return <div className="loading">加载中…</div>;

  return (
    <div>
      <h1 className="page-title">Admin 仪表盘</h1>

      <div className="grid grid-3">
        <div className="stat-card"><div className="stat-label">总玩家数</div><div className="stat-value">{stats.totalPlayers}</div></div>
        <div className="stat-card"><div className="stat-label">24h 活跃</div><div className="stat-value">{stats.activePlayers24h}</div></div>
        <div className="stat-card"><div className="stat-label">总收入 (¥)</div><div className="stat-value">{(stats.totalRevenue / 100).toFixed(2)}</div></div>
        <div className="stat-card"><div className="stat-label">流通钻石</div><div className="stat-value">💎 {stats.totalDiamonds}</div></div>
        <div className="stat-card"><div className="stat-label">24h 抽卡次数</div><div className="stat-value">{stats.gachaDraws24h}</div></div>
        <div className="stat-card"><div className="stat-label">24h 战斗次数</div><div className="stat-value">{stats.battles24h}</div></div>
      </div>

      <div className="card">
        <div className="card-title" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span>收入趋势</span>
          <div>
            {[7, 14, 30].map((d) => (
              <button key={d} className={days === d ? "btn" : "btn btn-secondary"} style={{ marginLeft: 4, padding: "4px 10px", fontSize: 12 }} onClick={() => refreshTrend(d)}>{d}天</button>
            ))}
          </div>
        </div>
        <ResponsiveContainer width="100%" height={280}>
          <LineChart data={trend}>
            <XAxis dataKey="date" stroke="#8a85a0" fontSize={12} />
            <YAxis stroke="#8a85a0" fontSize={12} />
            <Tooltip contentStyle={{ background: "#1a1825", border: "1px solid #2d2940", borderRadius: 8 }} />
            <Legend />
            <Line type="monotone" dataKey="revenue" stroke="#7c5cff" name="收入(分)" strokeWidth={2} />
            <Line type="monotone" dataKey="diamonds" stroke="#ffb547" name="钻石" strokeWidth={2} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="grid grid-2">
        <div className="card">
          <div className="card-title">角色稀有度分布</div>
          {rarity.length > 0 ? (
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie data={rarity} dataKey="count" nameKey="rarity" cx="50%" cy="50%" outerRadius={80} label={(e: any) => `${e.rarity} ${e.percentage}%`}>
                  {rarity.map((r) => <Cell key={r.rarity} fill={RARITY_COLORS[r.rarity] ?? "#8a85a0"} />)}
                </Pie>
                <Tooltip contentStyle={{ background: "#1a1825", border: "1px solid #2d2940", borderRadius: 8 }} />
              </PieChart>
            </ResponsiveContainer>
          ) : <div className="loading">暂无数据</div>}
        </div>

        <div className="card">
          <div className="card-title">稀有度数量</div>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={rarity}>
              <XAxis dataKey="rarity" stroke="#8a85a0" fontSize={12} />
              <YAxis stroke="#8a85a0" fontSize={12} />
              <Tooltip contentStyle={{ background: "#1a1825", border: "1px solid #2d2940", borderRadius: 8 }} />
              <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                {rarity.map((r) => <Cell key={r.rarity} fill={RARITY_COLORS[r.rarity] ?? "#8a85a0"} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {players && (
        <div className="card">
          <div className="card-title">玩家管理（第 {page} 页，共 {Math.ceil(players.total / players.pageSize)} 页）</div>
          <table>
            <thead><tr><th>用户名</th><th>等级</th><th>钻石</th><th>金币</th><th>积分</th><th>公会</th><th>角色数</th></tr></thead>
            <tbody>
              {players.data.map((p: any) => (
                <tr key={p.id}>
                  <td>{p.username}</td>
                  <td>Lv.{p.level}</td>
                  <td>💎 {p.diamonds}</td>
                  <td>🪙 {p.coins}</td>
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
