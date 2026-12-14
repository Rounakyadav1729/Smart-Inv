import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "../api";
import { Head, Notice, Stat, fmt } from "../ui.jsx";

export default function Sales() {
  const [d, setD] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    Promise.all([api.summary(), api.monthly(), api.top()]).then(([summary, monthly, top]) => setD({ summary, monthly, top })).catch((e) => setError(e.message));
  }, []);
  if (error) return <Notice>{error}</Notice>;
  if (!d) return <p className="muted">Loading sales...</p>;
  const { summary: s, monthly, top } = d;
  return (
    <>
      <Head title="Sales" sub={`${s.from} to ${s.to} · ${s.total_skus} products`} />
      <div className="cards">
        <Stat label="Total units sold" value={fmt(s.total_qty)} />
        <Stat label="Total revenue" value={s.total_revenue ? `₹${fmt(Math.round(s.total_revenue))}` : "-"} />
        <Stat label="Best seller" value={s.best_product.product} />
        <Stat label="Best month" value={s.best_month.month} />
      </div>
      <div className="grid2">
        <div className="card"><h2>Month-wise sales</h2>
          <ResponsiveContainer width="100%" height={280}><BarChart data={monthly}>
            <CartesianGrid stroke="#E5ECF6" vertical={false} /><XAxis dataKey="month" tick={{ fontSize: 11 }} interval={1} /><YAxis tick={{ fontSize: 12 }} />
            <Tooltip /><Bar dataKey="qty" name="Units" fill="#3B82F6" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div>
        <div className="card"><h2>Top selling products</h2>
          <ResponsiveContainer width="100%" height={280}><BarChart data={top} layout="vertical" margin={{ left: 20 }}>
            <CartesianGrid stroke="#E5ECF6" horizontal={false} /><XAxis type="number" tick={{ fontSize: 12 }} />
            <YAxis type="category" dataKey="product" width={90} tick={{ fontSize: 12 }} />
            <Tooltip /><Bar dataKey="qty" name="Units" fill="#F59E0B" radius={[0, 4, 4, 0]} /></BarChart></ResponsiveContainer></div>
      </div>
    </>
  );
}
