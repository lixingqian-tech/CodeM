import { useState, useEffect } from "react";
import { api } from "../api.js";

export default function PlayersPage() {
  const [players, setPlayers] = useState<any[]>([]);
  const [selected, setSelected] = useState<any | null>(null);
  const [chars, setChars] = useState<any[]>([]);
  const [newName, setNewName] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getPlayers().then(setPlayers).finally(() => setLoading(false));
  }, []);

  const selectPlayer = async (p: any) => {
    setSelected(p);
    setChars(await api.getPlayerChars(p.id));
  };

  const create = async () => {
    if (!newName.trim()) return;
    const p = await api.createPlayer(newName.trim());
    setNewName("");
    setPlayers([p, ...players]);
  };

  if (loading) return <div className="loading">加载中…</div>;

  return (
    <div>
      <h1 className="page-title">玩家</h1>

      <div className="card">
        <div className="card-title">创建玩家</div>
        <div style={{ display: "flex", gap: 8 }}>
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="玩家名"
            onKeyDown={(e) => e.key === "Enter" && create()}
          />
          <button className="btn" onClick={create}>创建</button>
        </div>
      </div>

      <div className="grid grid-2">
        <div className="card">
          <div className="card-title">玩家列表</div>
          <table>
            <thead>
              <tr><th>用户名</th><th>等级</th><th>钻石</th><th>金币</th></tr>
            </thead>
            <tbody>
              {players.map((p) => (
                <tr
                  key={p.id}
                  style={{ cursor: "pointer", background: selected?.id === p.id ? "var(--bg-elevated)" : undefined }}
                  onClick={() => selectPlayer(p)}
                >
                  <td>{p.username}</td>
                  <td>{p.level}</td>
                  <td>💎 {p.diamonds}</td>
                  <td>🪙 {p.coins}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="card">
          <div className="card-title">{selected ? `${selected.username} 的角色背包` : "选择玩家查看背包"}</div>
          {selected && (
            <div className="grid grid-2">
              {chars.map((c) => (
                <div key={c.id} className="card" style={{ margin: 0 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <strong>{c.name}</strong>
                    <span className={`rarity-badge rarity-${c.rarity}`}>{c.rarity}</span>
                  </div>
                  <div style={{ fontSize: 13, color: "var(--text-dim)", marginTop: 8 }}>
                    Lv.{c.level} · ATK {c.attack} · DEF {c.defense} · HP {c.hp}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
