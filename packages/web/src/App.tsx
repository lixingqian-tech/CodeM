import { Routes, Route, NavLink } from "react-router-dom";
import PlayersPage from "./pages/PlayersPage.js";
import GachaPage from "./pages/GachaPage.js";
import BattlePage from "./pages/BattlePage.js";
import RankingPage from "./pages/RankingPage.js";
import GuildsPage from "./pages/GuildsPage.js";
import RechargePage from "./pages/RechargePage.js";
import AdminPage from "./pages/AdminPage.js";

export default function App() {
  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `sidebar-link ${isActive ? "active" : ""}`;

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div className="sidebar-logo">⚔️ 星辰物语</div>
        <nav className="sidebar-nav">
          <NavLink to="/" end className={linkClass}>玩家</NavLink>
          <NavLink to="/gacha" className={linkClass}>抽卡</NavLink>
          <NavLink to="/battle" className={linkClass}>战斗</NavLink>
          <NavLink to="/ranking" className={linkClass}>排行榜</NavLink>
          <NavLink to="/guilds" className={linkClass}>公会</NavLink>
          <NavLink to="/recharge" className={linkClass}>充值</NavLink>
          <NavLink to="/admin" className={linkClass}>Admin</NavLink>
        </nav>
      </aside>
      <main className="main-content">
        <Routes>
          <Route path="/" element={<PlayersPage />} />
          <Route path="/gacha" element={<GachaPage />} />
          <Route path="/battle" element={<BattlePage />} />
          <Route path="/ranking" element={<RankingPage />} />
          <Route path="/guilds" element={<GuildsPage />} />
          <Route path="/recharge" element={<RechargePage />} />
          <Route path="/admin" element={<AdminPage />} />
        </Routes>
      </main>
    </div>
  );
}
