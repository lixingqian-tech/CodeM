import { useState, useEffect } from "react";
import { api } from "../api.js";

export default function GachaPage() {
  const [players, setPlayers] = useState<any[]>([]);
  const [pools, setPools] = useState<any[]>([]);
  const [playerId, setPlayerId] = useState("");
  const [poolId, setPoolId] = useState("");
  const [results, setResults] = useState<any[] | null>(null);
  const [logs, setLogs] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([api.getPlayers(), api.getPools()]).then(([ps, pls]) => {
      setPlayers(ps);
      setPools(pls);
      if (ps[0]) setPlayerId(ps[0].id);
      if (pls[0]) setPoolId(pls[0].id);
    });
  }, []);

  const draw = async (count: 1 | 10) => {
    if (!playerId || !poolId) return;
    setBusy(true);
    setError("");
    setResults(null);
    try {
      const res = await api.draw(playerId, poolId, count);
      setResults(res.results);
      const player = players.find((p) => p.id === playerId);
      if (player) {
        player.diamonds -= res.results.length * (pools.find((x) => x.id === poolId)?.costPerDraw ?? 0);
        setPlayers([...players]);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const loadLogs = async () => {
    if (!playerId) return;
    setLogs(await api.getGachaLogs(playerId));
  };

  const selectedPool = pools.find((p) => p.id === poolId);

  return (
    <div>
      <h1 className="page-title">祈愿抽卡</h1>

      <div className="card">
        <div className="card-title">选择玩家与卡池</div>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
          <select value={playerId} onChange={(e) => setPlayerId(e.target.value)}>
            {players.map((p) => (
              <option key={p.id} value={p.id}>{p.username} (💎{p.diamonds})</option>
            ))}
          </select>
          <select value={poolId} onChange={(e) => setPoolId(e.target.value)}>
            {pools.map((p) => (
              <option key={p.id} value={p.id}>{p.name} (💎{p.costPerDraw}/抽)</option>
            ))}
          </select>
          <button className="btn" disabled={busy} onClick={() => draw(1)}>单抽 💎{selectedPool?.costPerDraw ?? 0}</button>
          <button className="btn btn-gold" disabled={busy} onClick={() => draw(10)}>十连 💎{(selectedPool?.costPerDraw ?? 0) * 10}</button>
          <button className="btn btn-secondary" onClick={loadLogs}>查看历史</button>
        </div>
        {error && <div style={{ color: "var(--danger)", marginTop: 8 }}>{error}</div>}
      </div>

      {selectedPool && (
        <div className="card">
          <div className="card-title">{selectedPool.name} · 概率</div>
          <div className="grid grid-4">
            <div className="stat-card"><div className="stat-label">SSR</div><div className="stat-value" style={{ color: "var(--ssr)" }}>{(selectedPool.rateSSR * 100).toFixed(1)}%</div></div>
            <div className="stat-card"><div className="stat-label">SR</div><div className="stat-value" style={{ color: "var(--sr)" }}>{(selectedPool.rateSR * 100).toFixed(1)}%</div></div>
            <div className="stat-card"><div className="stat-label">R</div><div className="stat-value" style={{ color: "var(--r)" }}>{(selectedPool.rateR * 100).toFixed(1)}%</div></div>
            <div className="stat-card"><div className="stat-label">N</div><div className="stat-value" style={{ color: "var(--n)" }}>{(selectedPool.rateN * 100).toFixed(1)}%</div></div>
          </div>
        </div>
      )}

      {results && (
        <div className="card">
          <div className="card-title">抽卡结果</div>
          <div className="grid grid-4">
            {results.map((r, i) => (
              <div key={i} className="card gacha-result" style={{ margin: 0, textAlign: "center" }}>
                <span className={`rarity-badge rarity-${r.character.rarity}`}>{r.character.rarity}</span>
                <div style={{ marginTop: 8, fontWeight: 600 }}>{r.character.name}</div>
                {r.isNew ? <div style={{ color: "var(--gold)", fontSize: 12 }}>NEW!</div> : null}
              </div>
            ))}
          </div>
        </div>
      )}

      {logs.length > 0 && (
        <div className="card">
          <div className="card-title">抽卡历史</div>
          <table>
            <thead><tr><th>时间</th><th>角色</th><th>稀有度</th><th>是否新获</th></tr></thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id}>
                  <td>{new Date(l.createdAt).toLocaleString("zh-CN")}</td>
                  <td>{l.characterName}</td>
                  <td><span className={`rarity-badge rarity-${l.rarity}`}>{l.rarity}</span></td>
                  <td>{l.isNew ? "✅" : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
