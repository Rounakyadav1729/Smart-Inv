import { useEffect, useState } from "react";
import { api } from "../api";
import { Head, Notice, Pill, Stat, fmt } from "../ui.jsx";

export default function Inventory() {
  const [inv, setInv] = useState(null);
  const [filter, setFilter] = useState("All");
  const [error, setError] = useState("");
  useEffect(() => { api.inventory().then(setInv).catch((e) => setError(e.message)); }, []);
  if (error) return <Notice>{error}</Notice>;
  if (!inv) return <p className="muted">Loading stock...</p>;
  const count = (s) => inv.filter((i) => i.status === s).length;
  const rows = inv.filter((i) => filter === "All" || i.status === filter);
  return (
    <>
      <Head title="Inventory Stock" sub="Which products are running out and which are not selling" />
      <div className="cards">
        <Stat label="Low stock" value={count("Low stock")} tone="red" />
        <Stat label="Overstock" value={count("Overstock")} tone="blue" />
        <Stat label="Dead stock" value={count("Dead stock")} />
        <Stat label="Healthy" value={count("Healthy")} tone="green" />
      </div>
      <section className="card">
        <div className="row"><h2>Stock health</h2>
          <select aria-label="Filter by status" value={filter} onChange={(e) => setFilter(e.target.value)}>
            {["All", "Low stock", "Healthy", "Overstock", "Dead stock"].map((o) => <option key={o}>{o}</option>)}</select></div>
        <div className="scroll"><table>
          <thead><tr><th>SKU</th><th>Product</th><th className="r">Stock</th><th className="r">Avg daily sales</th><th className="r">Days of stock</th><th className="r">Lead time</th><th>Status</th></tr></thead>
          <tbody>{rows.map((i) => (
            <tr key={i.sku}><td><strong>{i.sku}</strong></td><td>{i.product}</td><td className="r">{fmt(i.current_stock)}</td>
              <td className="r">{i.avg_daily_sales}</td><td className="r">{i.days_of_stock ?? "-"}</td><td className="r">{i.lead_time_days} d</td><td><Pill status={i.status} /></td></tr>))}
            {!rows.length && <tr><td colSpan="7" className="muted">No products with this status.</td></tr>}</tbody>
        </table></div>
        <p className="muted small gap-top">Overstock means more than 90 days of stock. Dead stock means no sales in the last 60 days. Low stock means stock ends before a new order can arrive.</p>
      </section>
    </>
  );
}
