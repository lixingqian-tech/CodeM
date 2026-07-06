import { useState, useEffect } from "react";
import { api } from "../api.js";

export default function RankingPage() {
  const [type, setType] = useState("level");
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api.getRanking(type, 100).then(setData).finally(() => setLoading(false));
  }, [type]);

  const types = [
    { key: "level", label: "等级榜" },
    { key: "power", label: "战力榜" },
    { key: "arena", label: "竞技榜" },
  ];

  return (
    <div>
      <h1 className="page-title">排行榜</h1>

      <div className="card">
        <div style={{ display: "flex", gap: 8 }}>
          {types.map((t) => (
            <button
              key={t.key}
              className={type === t.key ? "btn" : "btn btn-secondary"}
              onClick={() => setType(t.key)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="loading">加载中…</div>
      ) : data ? (
        <div className="card">
          <div className="card-title">
            {types.find((t) => t.key === type)?.label} · 更新于 {new Date(data.updatedAt).toLocaleString("zh-CN")}
          </div>
          <table>
            <thead>
              <tr>
                <th>排名</th><th>玩家</th><th>等级</th><th>{type === "arena" ? "积分" : type === "power" ? "经验" : "等级"}</th><th>公会</th>
              </tr>
            </thead>
            <tbody>
              {data.entries.map((e: any) => (
                <tr key={e.playerId}>
                  <td style={{ fontWeight: e.rank <= 3 ? 700 : 400, color: e.rank === 1 ? "var(--gold)" : e.rank <= 3 ? "var(--primary)" : undefined }}>
                    {e.rank <= 3 ? ["🥇", "🥈", "🥉"][e.rank - 1] : `#${e.rank}`}
                  </td>
                  <td>{e.username}</td>
                  <td>Lv.{e.level}</td>
                  <td>{e.score}</td>
                  <td>{e.guildName ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
