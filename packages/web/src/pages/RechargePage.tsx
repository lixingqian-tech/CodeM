import { useState, useEffect } from "react";
import { api } from "../api.js";

export default function RechargePage() {
  const [players, setPlayers] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [playerId, setPlayerId] = useState("");
  const [orders, setOrders] = useState<any[]>([]);

  useEffect(() => {
    Promise.all([api.getPlayers(), api.getProducts()]).then(([ps, prds]) => {
      setPlayers(ps);
      setProducts(prds);
      if (ps[0]) setPlayerId(ps[0].id);
    });
  }, []);

  useEffect(() => {
    if (!playerId) return;
    api.getOrders(playerId).then(setOrders);
  }, [playerId]);

  const buy = async (productId: string) => {
    if (!playerId) return;
    const order = await api.createOrder(playerId, productId);
    await api.payOrder(order.id);
    const player = players.find((p) => p.id === playerId);
    if (player) {
      player.diamonds += order.diamonds;
      setPlayers([...players]);
    }
    setOrders(await api.getOrders(playerId));
  };

  const selected = players.find((p) => p.id === playerId);

  return (
    <div>
      <h1 className="page-title">充值中心</h1>

      <div className="card">
        <div className="card-title">选择玩家</div>
        <select value={playerId} onChange={(e) => setPlayerId(e.target.value)}>
          {players.map((p) => (
            <option key={p.id} value={p.id}>{p.username} (💎{p.diamonds})</option>
          ))}
        </select>
      </div>

      <div className="card">
        <div className="card-title">充值商品（模拟支付，点击即到账）</div>
        <div className="grid grid-3">
          {products.map((p) => (
            <div key={p.id} className="card" style={{ margin: 0, textAlign: "center" }}>
              <div style={{ fontWeight: 700, fontSize: 16 }}>{p.name}</div>
              <div style={{ color: "var(--gold)", fontSize: 24, margin: "8px 0" }}>💎 {p.diamonds + p.bonus}</div>
              {p.bonus > 0 && <div style={{ color: "var(--success)", fontSize: 12 }}>含额外赠送 {p.bonus}</div>}
              <div style={{ color: "var(--text-dim)", margin: "4px 0 12px" }}>¥ {(p.amountCny / 100).toFixed(2)}</div>
              <button className="btn btn-gold" onClick={() => buy(p.id)}>立即充值</button>
            </div>
          ))}
        </div>
      </div>

      {orders.length > 0 && (
        <div className="card">
          <div className="card-title">{selected?.username} 的订单记录</div>
          <table>
            <thead><tr><th>时间</th><th>商品</th><th>金额</th><th>钻石</th><th>状态</th></tr></thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <td>{new Date(o.createdAt).toLocaleString("zh-CN")}</td>
                  <td>{o.productId}</td>
                  <td>¥ {(o.amountCny / 100).toFixed(2)}</td>
                  <td>💎 {o.diamonds}</td>
                  <td style={{ color: o.status === "paid" ? "var(--success)" : "var(--text-dim)" }}>{o.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
