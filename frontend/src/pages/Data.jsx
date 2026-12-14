import { useEffect, useState } from "react";
import { api } from "../api";
import { Head, Notice, fmt } from "../ui.jsx";

export default function Data({ onChange, onRefresh }) {
  const [name, setName] = useState("");
  const [sales, setSales] = useState(null);
  const [stock, setStock] = useState(null);
  const [list, setList] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [warn, setWarn] = useState("");

  const load = () => api.datasets().then(setList).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  async function run(fn, goNext = true) {
    setBusy(true); setError(""); setWarn("");
    try {
      const r = await fn();
      if (r?.missing_in_stock?.length) setWarn(`These products have no stock row, so stock decisions are skipped: ${r.missing_in_stock.join(", ")}`);
      await load();
      if (goNext && !r?.missing_in_stock?.length) onChange(); else await onRefresh();
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  const upload = () => run(() => {
    const fd = new FormData();
    fd.append("name", name); fd.append("sales_file", sales); fd.append("stock_file", stock);
    return api.upload(fd);
  });

  return (
    <>
      <Head title="My Data" sub="Upload your sales history and current stock. Each upload is saved to your account." />
      <section className="card">
        <h2>New upload</h2>
        <label>Dataset name (optional)<input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Dec 2026 sales" /></label>
        <div className="grid2 gap-top">
          <div className="drop">
            <label htmlFor="sales"><strong>Sales history</strong></label>
            <div className="muted small">CSV or Excel: date, sku, qty (product, price optional)</div>
            <input id="sales" type="file" accept=".csv,.xlsx,.xls" onChange={(e) => setSales(e.target.files[0])} />
          </div>
          <div className="drop">
            <label htmlFor="stock"><strong>Current stock</strong></label>
            <div className="muted small">CSV or Excel: sku, current_stock (lead_time_days, owner_email optional)</div>
            <input id="stock" type="file" accept=".csv,.xlsx,.xls" onChange={(e) => setStock(e.target.files[0])} />
          </div>
        </div>
        {error && <div className="gap-top"><Notice>{error}</Notice></div>}
        {warn && <div className="gap-top"><Notice kind="warn">{warn}</Notice></div>}
        <div className="actions gap-top">
          <button className="btn" disabled={!sales || !stock || busy} onClick={upload}>{busy ? "Processing..." : "Upload and analyse"}</button>
          <button className="btn outline" disabled={busy} onClick={() => run(api.sample)}>Use sample data</button>
        </div>
      </section>

      <section className="card">
        <h2>Your datasets</h2>
        {!list.length && <p className="muted">No uploads yet.</p>}
        {!!list.length && (
          <div className="scroll"><table>
            <thead><tr><th>Name</th><th>Uploaded</th><th className="r">Rows</th><th className="r">Products</th><th>Date range</th><th>Status</th><th></th></tr></thead>
            <tbody>{list.map((d) => (
              <tr key={d.id}>
                <td><strong>{d.name}</strong></td><td>{String(d.uploaded_at).slice(0, 10)}</td>
                <td className="r">{fmt(d.rows)}</td><td className="r">{d.skus}</td><td>{d.date_from} to {d.date_to}</td>
                <td>{d.is_active ? <span className="pill healthy">In use</span> : <span className="muted">-</span>}</td>
                <td className="actions">
                  {!d.is_active && <button className="btn outline small-btn" onClick={() => run(async () => { await api.activate(d.id); return {}; })}>Use this</button>}
                  <button className="btn danger small-btn" onClick={() => { if (confirm(`Delete "${d.name}"?`)) run(async () => { await api.remove(d.id); return {}; }, false); }}>Delete</button>
                </td>
              </tr>))}
            </tbody>
          </table></div>
        )}
      </section>
    </>
  );
}
