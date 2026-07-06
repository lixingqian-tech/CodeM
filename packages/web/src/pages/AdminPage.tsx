import { useState, useEffect } from "react";
import { api } from "../api.js";

// ⚠️ Admin 仪表盘 — 原始版本（无图表、无可视化）
// 当前只有原始 API 数据的表格展示，没有任何可视化图表。
// 这是 demo/feature-admin-dashboard 的预埋点：留给演示时让 CodeM 一句话生成可视化仪表盘。
export default function AdminPage() {
  const [stats, setStats] = useState<any | null>(null);
  const [players, setPlayers] = useState<any | null>(null);
  const [page, setPage] = useState(1);
  const [rawJson, setRawJson] = useState("");

  useEffect(() => {
    Promise.all([api.getStats(), api.getAdminPlayers(1)]).then(([s, p]) => {
      setStats(s);
      setPlayers(p);
      setRawJson(JSON.stringify(s, null, 2));
    });
  }, []);

  const loadPage = async (p: number) => {
    setPage(p);
    setPlayers(await api.getAdminPlayers(p));
  };

  if (!stats) return <div className="loading">加载中…</div>;

  return (
    <div>
      <h1 className="page-title">Admin</h1>

      <div className="card">
        <div className="card-title">原始统计数据（GET /api/admin/stats）</div>
        <table>
          <tbody>
            <tr><td>totalPlayers</td><td>{stats.totalPlayers}</td></tr>
            <tr><td>activePlayers24h</td><td>{stats.activePlayers24h}</td></tr>
            <tr><td>totalRevenue</td><td>{stats.totalRevenue}</td></tr>
            <tr><td>totalDiamonds</td><td>{stats.totalDiamonds}</td></tr>
            <tr><td>gachaDraws24h</td><td>{stats.gachaDraws24h}</td></tr>
            <tr><td>battles24h</td><td>{stats.battles24h}</td></tr>
          </tbody>
        </table>
      </div>

      <div className="card">
        <div className="card-title">Raw JSON</div>
        <pre style={{ background: "var(--bg-elevated)", padding: 12, borderRadius: 8, overflow: "auto", fontSize: 13 }}>
{rawJson}
        </pre>
      </div>

      {players && (
        <div className="card">
          <div className="card-title">玩家列表（第 {page} 页，共 {Math.ceil(players.total / players.pageSize)} 页）</div>
          <table>
            <thead><tr><th>用户名</th><th>等级</th><th>钻石</th><th>金币</th><th>积分</th><th>公会</th><th>角色数</th></tr></thead>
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

      <div className="card" style={{ borderColor: "var(--gold)", opacity: 0.7 }}>
        <div className="card-title" style={{ color: "var(--gold)" }}>💡 可用但未消费的 API</div>
        <ul style={{ color: "var(--text-dim)", fontSize: 14, paddingLeft: 20, lineHeight: 1.8 }}>
          <li><code>GET /api/admin/revenue-trend?days=7</code> — 收入趋势（未展示）</li>
          <li><code>GET /api/admin/rarity-distribution</code> — 角色稀有度分布（未展示）</li>
          <li><code>GET /api/admin/players?page=1&pageSize=20</code> — 玩家分页（已用表格展示）</li>
        </ul>
        <div style={{ color: "var(--text-dim)", fontSize: 13, marginTop: 8 }}>
          这些 API 已就绪，但前端没有任何可视化图表。等待一句话生成仪表盘 →
        </div>
      </div>
    </div>
  );
}
