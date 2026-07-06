import { useState, useEffect } from "react";
import { api } from "../api.js";

export default function GuildsPage() {
  const [guilds, setGuilds] = useState<any[]>([]);
  const [players, setPlayers] = useState<any[]>([]);
  const [newName, setNewName] = useState("");
  const [leaderId, setLeaderId] = useState("");
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const [gs, ps] = await Promise.all([api.getGuilds(), api.getPlayers()]);
    setGuilds(gs);
    setPlayers(ps);
    if (ps[0]) setLeaderId(ps[0].id);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const create = async () => {
    if (!newName.trim() || !leaderId) return;
    try {
      await api.createGuild(newName.trim(), leaderId);
      setNewName("");
      await load();
    } catch (e) {
      alert((e as Error).message);
    }
  };

  const join = async (guildId: string) => {
    const playerId = prompt("输入要加入的玩家 ID（从玩家页复制）");
    if (!playerId) return;
    try {
      await api.joinGuild(guildId, playerId);
      await load();
    } catch (e) {
      alert((e as Error).message);
    }
  };

  if (loading) return <div className="loading">加载中…</div>;

  return (
    <div>
      <h1 className="page-title">公会</h1>

      <div className="card">
        <div className="card-title">创建公会</div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="公会名" />
          <select value={leaderId} onChange={(e) => setLeaderId(e.target.value)}>
            {players.map((p) => <option key={p.id} value={p.id}>{p.username}</option>)}
          </select>
          <button className="btn" onClick={create}>创建</button>
        </div>
      </div>

      <div className="grid grid-2">
        {guilds.map((g) => (
          <div key={g.id} className="card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div className="card-title" style={{ margin: 0 }}>{g.name}</div>
              <button className="btn btn-secondary" onClick={() => join(g.id)}>加入</button>
            </div>
            <div style={{ marginTop: 12, color: "var(--text-dim)", fontSize: 14 }}>
              Lv.{g.level} · 成员 {g.memberCount}/{g.maxMembers} · 总战力 {g.totalPower} · 资金 {g.fund}
            </div>
            {g.members?.length > 0 && (
              <div style={{ marginTop: 12 }}>
                <table>
                  <thead><tr><th>成员</th><th>等级</th><th>积分</th></tr></thead>
                  <tbody>
                    {g.members.map((m: any) => (
                      <tr key={m.id}>
                        <td>{m.username}{m.id === g.leaderId ? " 👑" : ""}</td>
                        <td>Lv.{m.level}</td>
                        <td>{m.rating}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
