import { useEffect, useState } from "react";
import { Area, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "../api";
import { Head, Notice, Pill, Stat, fmt } from "../ui.jsx";

export default function Forecast() {
  const [products, setProducts] = useState([]);
  const [sku, setSku] = useState("ALL");
  const [horizon, setHorizon] = useState("month");
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { api.products().then(setProducts).catch((e) => setError(e.message)); }, []);

  async function run() {
    setBusy(true); setError("");
    try { setRes(await api.forecast({ sku, horizon })); } catch (e) { setError(e.message); setRes(null); } finally { setBusy(false); }
  }
  const chart = res && [...res.history.map((h) => ({ date: h.date, actual: h.qty })), ...res.forecast.map((f) => ({ date: f.date, forecast: f.qty, band: [f.low, f.high] }))];
  const st = res?.stock;
  return (
    <>
      <Head title="Demand Forecast" sub="Predict next week or next month and check if your stock is enough" />
      <div className="card row wrap">
        <label>Product<select value={sku} onChange={(e) => setSku(e.target.value)}><option value="ALL">All products</option>
          {products.map((p) => <option key={p.sku} value={p.sku}>{p.sku} · {p.product}</option>)}</select></label>
        <label>Period<select value={horizon} onChange={(e) => setHorizon(e.target.value)}><option value="week">Next week</option><option value="month">Next month</option></select></label>
        <button className="btn" onClick={run} disabled={busy}>{busy ? "Forecasting..." : "Run forecast"}</button>
      </div>
      {error && <Notice>{error}</Notice>}
      {res?.warning && <Notice kind="warn">{res.warning}</Notice>}
      {res && (<>
        <div className="cards">
          <Stat label={`Predicted sales, ${horizon === "week" ? "next 7 days" : "next 30 days"}`} value={`${fmt(res.total)} units`} />
          <Stat label="Best model" value={res.model} /><Stat label="Forecast error (WAPE)" value={`${res.wape}%`} />
          {st && <Stat label="Stock lasts" value={st.days_left == null ? "No demand" : `${st.days_left} days`} />}
        </div>
        {st && (<div className="card"><div className="row"><h2>Stock decision</h2><Pill status={st.status} /></div><p>{st.message}</p>
          <p className="muted">Current stock {fmt(st.current)} · lead time {st.lead_time_days} days · safety stock {fmt(st.safety_stock)} · reorder point {fmt(st.reorder_point)} · suggested order {fmt(st.order_qty)}</p></div>)}
        <div className="card"><h2>Past sales and forecast (units per day)</h2>
          <ResponsiveContainer width="100%" height={320}><ComposedChart data={chart}>
            <CartesianGrid stroke="#E5ECF6" vertical={false} /><XAxis dataKey="date" tick={{ fontSize: 11 }} minTickGap={40} /><YAxis tick={{ fontSize: 12 }} />
            <Tooltip /><Legend />
            <Area dataKey="band" name="95% range" stroke="none" fill="#3B82F6" fillOpacity={0.15} />
            <Line dataKey="actual" name="Actual" stroke="#334155" dot={false} strokeWidth={2} />
            <Line dataKey="forecast" name="Forecast" stroke="#2563EB" dot={false} strokeWidth={2.5} strokeDasharray="6 4" />
          </ComposedChart></ResponsiveContainer></div>
        <div className="card"><h2>Model comparison (last weeks used as test data)</h2><table>
          <thead><tr><th>Model</th><th className="r">Error (WAPE)</th></tr></thead>
          <tbody>{res.models.map((m) => (<tr key={m.model}><td>{m.model}{m.model === res.model && <strong> · selected</strong>}</td><td className="r">{m.wape}%</td></tr>))}</tbody></table></div>
      </>)}
    </>
  );
}
