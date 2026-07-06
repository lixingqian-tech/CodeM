import { useState, useEffect } from "react";
import { api } from "../api.js";

export default function BattlePage() {
  const [players, setPlayers] = useState<any[]>([]);
  const [attackerId, setAttackerId] = useState("");
  const [defenderId, setDefenderId] = useState("");
  const [attackerChars, setAttackerChars] = useState<any[]>([]);
  const [defenderChars, setDefenderChars] = useState<any[]>([]);
  const [atkCharId, setAtkCharId] = useState("");
  const [defCharId, setDefCharId] = useState("");
  const [result, setResult] = useState<any | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.getPlayers().then(setPlayers);
  }, []);

  useEffect(() => {
    if (!attackerId) return;
    api.getPlayerChars(attackerId).then((cs) => {
      setAttackerChars(cs);
      if (cs[0]) setAtkCharId(cs[0].id);
    });
  }, [attackerId]);

  useEffect(() => {
    if (!defenderId) return;
    api.getPlayerChars(defenderId).then((cs) => {
      setDefenderChars(cs);
      if (cs[0]) setDefCharId(cs[0].id);
    });
  }, [defenderId]);

  const fight = async () => {
    if (!atkCharId || !defCharId) return;
    setBusy(true);
    setResult(null);
    try {
      setResult(await api.battle(atkCharId, defCharId, "pvp"));
    } catch (e) {
      alert((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <h1 className="page-title">竞技场 · PvP 战斗</h1>

      <div className="grid grid-2">
        <div className="card">
          <div className="card-title">⚔️ 攻方</div>
          <select value={attackerId} onChange={(e) => setAttackerId(e.target.value)}>
            <option value="">选择玩家</option>
            {players.map((p) => <option key={p.id} value={p.id}>{p.username}</option>)}
          </select>
          {attackerChars.length > 0 && (
            <select value={atkCharId} onChange={(e) => setAtkCharId(e.target.value)} style={{ marginTop: 8, width: "100%" }}>
              {attackerChars.map((c) => (
                <option key={c.id} value={c.id}>[{c.rarity}] {c.name} Lv.{c.level}</option>
              ))}
            </select>
          )}
        </div>

        <div className="card">
          <div className="card-title">🛡️ 守方</div>
          <select value={defenderId} onChange={(e) => setDefenderId(e.target.value)}>
            <option value="">选择玩家</option>
            {players.map((p) => <option key={p.id} value={p.id}>{p.username}</option>)}
          </select>
          {defenderChars.length > 0 && (
            <select value={defCharId} onChange={(e) => setDefCharId(e.target.value)} style={{ marginTop: 8, width: "100%" }}>
              {defenderChars.map((c) => (
                <option key={c.id} value={c.id}>[{c.rarity}] {c.name} Lv.{c.level}</option>
              ))}
            </select>
          )}
        </div>
      </div>

      <div style={{ textAlign: "center", margin: "16px 0" }}>
        <button className="btn" disabled={busy || !atkCharId || !defCharId} onClick={fight}>
          {busy ? "战斗中…" : "开战！"}
        </button>
      </div>

      {result && (
        <div className="card">
          <div className="card-title">
            结果：{result.winner === "attacker" ? "⚔️ 攻方胜利" : "🛡️ 守方胜利"} · {result.totalTurns} 回合
          </div>
          {result.ratingChange && (
            <div style={{ marginBottom: 12, color: "var(--text-dim)" }}>
              积分变化：攻方 {result.ratingChange.attacker > 0 ? "+" : ""}{result.ratingChange.attacker} / 守方 {result.ratingChange.defender > 0 ? "+" : ""}{result.ratingChange.defender}
            </div>
          )}
          <div style={{ maxHeight: 300, overflowY: "auto" }}>
            {result.logs.map((l: any, i: number) => (
              <div key={i} style={{ padding: "4px 0", color: l.actor === "attacker" ? "var(--primary)" : "var(--text-dim)" }}>
                <span style={{ color: "var(--text-dim)", marginRight: 8 }}>T{l.turn}</span>
                {l.description} <span style={{ color: "var(--gold)" }}>-{l.damage} HP</span>
              </div>
            ))}
          </div>
          <div style={{ marginTop: 12, color: "var(--success)" }}>
            经验 +{result.expGained} · 金币 +{result.coinsGained}
          </div>
        </div>
      )}
    </div>
  );
}
