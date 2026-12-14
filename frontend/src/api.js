const BASE = import.meta.env.VITE_API_URL || "";

export const tokenStore = {
  get: () => localStorage.getItem("token"),
  set: (t) => localStorage.setItem("token", t),
  clear: () => localStorage.removeItem("token"),
};

async function req(path, opts = {}) {
  const headers = { ...(opts.headers || {}) };
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;
  let res;
  try { res = await fetch(`${BASE}/api${path}`, { ...opts, headers }); }
  catch { throw new Error("Cannot reach the backend. Start it with: python -m uvicorn main:app --reload --port 8000"); }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && token) { tokenStore.clear(); window.dispatchEvent(new Event("auth-expired")); }
  if (!res.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Request failed");
  return data;
}
const json = (method, body) => ({ method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

export const api = {
  register: (b) => req("/auth/register", json("POST", b)),
  login: (b) => req("/auth/login", json("POST", b)),
  me: () => req("/auth/me"),
  status: () => req("/status"),
  datasets: () => req("/datasets"),
  upload: (fd) => req("/datasets/upload", { method: "POST", body: fd }),
  sample: () => req("/datasets/sample", { method: "POST" }),
  activate: (id) => req(`/datasets/${id}/activate`, { method: "POST" }),
  remove: (id) => req(`/datasets/${id}`, { method: "DELETE" }),
  products: () => req("/products"),
  summary: () => req("/analytics/summary"),
  monthly: () => req("/analytics/monthly"),
  top: () => req("/analytics/top-products"),
  inventory: () => req("/analytics/inventory"),
  forecast: (b) => req("/forecast", json("POST", b)),
  report: () => req("/report"),
};
