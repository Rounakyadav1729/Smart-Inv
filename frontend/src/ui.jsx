export const fmt = (n) => (n == null ? "-" : Number(n).toLocaleString("en-IN"));

export function Pill({ status }) {
  return <span className={`pill ${String(status).toLowerCase().replace(/\s+/g, "-")}`}>{status}</span>;
}
export function Stat({ label, value, tone }) {
  return (<div className="card stat-card"><div className="muted">{label}</div><div className={`stat ${tone || ""}`}>{value}</div></div>);
}
export function Notice({ kind = "error", children }) {
  return <div className={`notice ${kind}`} role={kind === "error" ? "alert" : "status"}>{children}</div>;
}
export function Head({ title, sub, children }) {
  return (<div className="head"><div><h1>{title}</h1>{sub && <p className="muted">{sub}</p>}</div><div className="actions">{children}</div></div>);
}
