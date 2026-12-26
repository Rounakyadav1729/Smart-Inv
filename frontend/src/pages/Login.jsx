import { useState } from "react";
import { api, tokenStore } from "../api";
import { Notice } from "../ui.jsx";

export default function Login({ onLogin }) {
  const [mode, setMode] = useState("login");
  const [f, setF] = useState({ name: "", email: "demo@gmail.com", password: "12345678" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault(); setBusy(true); setError("");
    try {
      const r = mode === "login" ? await api.login(f) : await api.register(f);
      tokenStore.set(r.token); onLogin(r.user);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  return (
    <div className="authwrap">
      <form className="card authcard" onSubmit={submit}>
        <div className="brand"><span className="logo" />StockSense</div>
        <h1>{mode === "login" ? "Welcome back" : "Create your account"}</h1>
        <p className="muted">Smart inventory and demand forecasting for your business.</p>
        <p className="muted">For Demo Login Use Autofill Login </p>
        {mode === "register" && (<label>Name<input value={f.name} onChange={set("name")} autoComplete="name" /></label>)}
        <label>Email<input type="email" required value={f.email} onChange={set("email")} autoComplete="email" /></label>
        <label>Password<input type="password" required minLength={8} value={f.password} onChange={set("password")}
          autoComplete={mode === "login" ? "current-password" : "new-password"} /></label>
        {mode === "register" && <div className="muted small">Use at least 8 characters.</div>}
        {error && <Notice>{error}</Notice>}
        <button className="btn" disabled={busy}>{busy ? "Please wait..." : mode === "login" ? "Log in" : "Sign up"}</button>
        <button type="button" className="link" onClick={() => { setMode(mode === "login" ? "register" : "login"); setError(""); }}>
          {mode === "login" ? "New here? Create an account" : "Already have an account? Log in"}
        </button>
      </form>
    </div>
  );
}
