import { useCallback, useEffect, useState } from "react";
import { api, tokenStore } from "./api";
import Login from "./pages/Login.jsx";
import Data from "./pages/Data.jsx";
import Sales from "./pages/Sales.jsx";
import Inventory from "./pages/Inventory.jsx";
import Forecast from "./pages/Forecast.jsx";
import Report from "./pages/Report.jsx";

const MENU = [
  ["sales", "Sales", "📈"],
  ["inventory", "Inventory Stock", "📦"],
  ["forecast", "Demand Forecast", "🔮"],
  ["report", "Report", "📄"],
  ["data", "My Data", "🗂️"],
];

export default function App() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(!!tokenStore.get());
  const [loaded, setLoaded] = useState(false);
  const [page, setPage] = useState("data");

  const refresh = useCallback(async () => {
    try { const s = await api.status(); setLoaded(s.loaded); return s.loaded; } catch { return false; }
  }, []);

  useEffect(() => {
    if (!tokenStore.get()) return;
    api.me().then(async (u) => { setUser(u); setPage((await refresh()) ? "sales" : "data"); })
      .catch(() => tokenStore.clear()).finally(() => setChecking(false));
  }, [refresh]);

  useEffect(() => {
    const out = () => { setUser(null); setLoaded(false); };
    window.addEventListener("auth-expired", out);
    return () => window.removeEventListener("auth-expired", out);
  }, []);

  if (checking) return <p className="muted center">Loading...</p>;
  if (!user) return <Login onLogin={async (u) => { setUser(u); setPage((await refresh()) ? "sales" : "data"); }} />;

  const logout = () => { tokenStore.clear(); setUser(null); setLoaded(false); };
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand"><span className="logo" />StockSense</div>
        <nav>
          {MENU.map(([id, label, icon]) => (
            <button key={id} className={`navbtn ${page === id ? "active" : ""}`}
              disabled={id !== "data" && !loaded} onClick={() => setPage(id)}>
              <span aria-hidden="true">{icon}</span>{label}
            </button>
          ))}
        </nav>
        <div className="userbox">
          <div className="small muted">{user.name || "Signed in"}</div>
          <div className="small">{user.email}</div>
          <button className="btn outline small-btn" onClick={logout}>Log out</button>
        </div>
      </aside>
      <main className="page">
        {page === "sales" && loaded && <Sales />}
        {page === "inventory" && loaded && <Inventory />}
        {page === "forecast" && loaded && <Forecast />}
        {page === "report" && loaded && <Report />}
        {page === "data" && <Data onChange={async () => { if (await refresh()) setPage("sales"); }} onRefresh={refresh} />}
      </main>
    </div>
  );
}
