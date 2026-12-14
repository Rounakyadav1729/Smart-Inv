import { useEffect, useState } from "react";
import { api } from "../api";
import { Head, Notice, Pill, Stat, fmt } from "../ui.jsx";

export default function Report() {
  const [r, setR] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => { api.report().then(setR).catch((e) => setError(e.message)); }, []);
  if (error) return <Notice>{error}</Notice>;
  if (!r) return <p className="muted">Building report. This can take a few seconds...</p>;

  const names = (st) => r.items.filter((i) => i.status === st).map((i) => i.product).join(", ");
  const insights = [
    `Best selling product is ${r.summary.best_product.product} (${fmt(r.summary.best_product.qty)} units). Best month was ${r.summary.best_month.month}.`,
    r.urgent_count ? `${r.urgent_count} product(s) need an urgent order: ${names("Urgent")}.` : "No product needs an urgent order.",
    names("Overstock") ? `Overstock, avoid new orders: ${names("Overstock")}.` : "No overstock found.",
    `Total suggested order for the next 30 days: ${fmt(r.total_order_qty)} units.`,
  ];
  function download() {
    const head = ["SKU", "Product", "Forecast 30d", "Current stock", "Days left", "Status", "Order qty", "Model", "WAPE %"];
    const rows = r.items.map((i) => [i.sku, i.product, i.forecast_30d, i.current_stock ?? "", i.days_left ?? "", i.status, i.order_qty, i.model, i.wape]);
    const csv = [head, ...rows].map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "reorder_report.csv"; a.click();
  }
  return (
    <>
      <Head title="Report" sub={`Next 30 days · ${r.summary.from} to ${r.summary.to} data`}>
        <button className="btn outline noprint" onClick={() => window.print()}>Print</button>
        <button className="btn noprint" onClick={download}>Download CSV</button>
      </Head>
      <div className="cards">
        <Stat label="Products" value={r.items.length} /><Stat label="Urgent orders" value={r.urgent_count} tone="red" />
        <Stat label="Total order qty" value={fmt(r.total_order_qty)} />
        <Stat label="Total units sold" value={fmt(r.summary.total_qty)} />
      </div>
      <section className="card"><h2>Key insights</h2><ul className="insights">{insights.map((t) => <li key={t}>{t}</li>)}</ul></section>
      <section className="card"><h2>Reorder recommendations</h2>
        <div className="scroll"><table>
          <thead><tr><th>SKU</th><th>Product</th><th className="r">Forecast 30d</th><th className="r">Stock</th><th className="r">Days left</th><th>Status</th><th className="r">Order qty</th><th>Responsible</th></tr></thead>
          <tbody>{r.items.map((i) => (
            <tr key={i.sku}><td><strong>{i.sku}</strong></td><td>{i.product}</td><td className="r">{fmt(i.forecast_30d)}</td><td className="r">{fmt(i.current_stock)}</td>
              <td className="r">{i.days_left ?? "-"}</td><td><Pill status={i.status} /></td><td className="r"><strong>{fmt(i.order_qty)}</strong></td><td className="small">{i.owner_email || "-"}</td></tr>))}</tbody>
        </table></div>
        {!!r.skipped.length && <p className="muted small gap-top">Skipped (less than 3 weeks of sales): {r.skipped.join(", ")}</p>}
      </section>
    </>
  );
}
