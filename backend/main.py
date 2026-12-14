import io
import os
import re
import shutil
from collections import OrderedDict
from datetime import date

import pandas as pd
from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

import analytics as an
import auth
import forecasting as fc
from db import DATA_DIR, init, run
from pathlib import Path

SAMPLE = Path(__file__).parent / "sample_data"
MAX_BYTES, MAX_ROWS = 10 * 1024 * 1024, 500_000

init()
app = FastAPI(title="StockSense API")
ORIGINS = os.getenv("ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173,https://smart-inv-ckwn.vercel.app/").split(",")
app.add_middleware(CORSMiddleware, allow_origins=ORIGINS, allow_methods=["*"], allow_headers=["*"])

# ---------- helpers ----------
CACHE = OrderedDict()  # (user_id, dataset_id) -> (sales, stock); keeps recent datasets in memory

def folder(uid, did):
    return DATA_DIR / str(uid) / str(did)

def load(uid, did):
    key = (uid, did)
    if key not in CACHE:
        d = folder(uid, did)
        CACHE[key] = (pd.read_csv(d / "sales.csv", parse_dates=["date"], dtype={"sku": str}),
                      pd.read_csv(d / "stock.csv", dtype={"sku": str}))
        if len(CACHE) > 20:
            CACHE.popitem(last=False)
    CACHE.move_to_end(key)
    return CACHE[key]

def active(uid):
    return run("SELECT * FROM datasets WHERE user_id=? AND is_active=1", (uid,), "one")

def need(uid):
    ds = active(uid)
    if not ds:
        raise HTTPException(400, "Upload your sales and stock files first.")
    return load(uid, ds["id"])

def owned(uid, did):
    ds = run("SELECT * FROM datasets WHERE id=? AND user_id=?", (did, uid), "one")  # owner check
    if not ds:
        raise HTTPException(404, "Dataset not found.")
    return ds

def read_any(raw: bytes, name: str):
    if len(raw) > MAX_BYTES:
        raise HTTPException(413, f"{name} is larger than 10 MB.")
    try:
        if name.lower().endswith((".xlsx", ".xls")):
            return pd.read_excel(io.BytesIO(raw))
        return pd.read_csv(io.BytesIO(raw))
    except Exception:
        raise HTTPException(400, f"Could not read {name}. Upload a valid CSV or Excel file.")

def create_dataset(uid, name, sales_df, stock_df):
    try:
        sales, stock = an.clean_sales(sales_df), an.clean_stock(stock_df)
    except ValueError as e:
        raise HTTPException(400, str(e))
    if len(sales) > MAX_ROWS:
        raise HTTPException(400, f"Too many rows (limit {MAX_ROWS:,}).")
    did = run("INSERT INTO datasets(user_id,name,rows,skus,date_from,date_to) VALUES(?,?,?,?,?,?)",
              (uid, name, len(sales), int(sales.sku.nunique()), str(sales.date.min().date()), str(sales.date.max().date())))
    d = folder(uid, did)
    d.mkdir(parents=True, exist_ok=True)
    sales.to_csv(d / "sales.csv", index=False)
    stock.to_csv(d / "stock.csv", index=False)
    run("UPDATE datasets SET is_active=CASE WHEN id=? THEN 1 ELSE 0 END WHERE user_id=?", (did, uid))
    CACHE[(uid, did)] = (sales, stock)
    return {"id": did, "rows": len(sales), "skus": int(sales.sku.nunique()),
            "missing_in_stock": sorted(set(sales.sku) - set(stock.sku))}

# ---------- auth ----------
class Cred(BaseModel):
    email: str
    password: str
    name: str = ""

@app.post("/api/auth/register")
def register(c: Cred):
    email = c.email.strip().lower()
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
        raise HTTPException(400, "Enter a valid email address.")
    if not 8 <= len(c.password) <= 72:
        raise HTTPException(400, "Password must be 8 to 72 characters.")
    if run("SELECT id FROM users WHERE email=?", (email,), "one"):
        raise HTTPException(409, "This email is already registered.")
    uid = run("INSERT INTO users(email,name,password_hash) VALUES(?,?,?)", (email, c.name.strip(), auth.hash_pw(c.password)))
    return {"token": auth.make_token(uid), "user": {"id": uid, "email": email, "name": c.name.strip()}}

@app.post("/api/auth/login")
def login(c: Cred):
    u = run("SELECT * FROM users WHERE email=?", (c.email.strip().lower(),), "one")
    if not u or not auth.check_pw(c.password, u["password_hash"]):
        raise HTTPException(400, "Wrong email or password.")
    return {"token": auth.make_token(u["id"]), "user": {"id": u["id"], "email": u["email"], "name": u["name"]}}

@app.get("/api/auth/me")
def me(u=Depends(auth.current_user)):
    return u

# ---------- datasets ----------
@app.get("/api/status")
def status(u=Depends(auth.current_user)):
    return {"loaded": active(u["id"]) is not None}

@app.get("/api/datasets")
def datasets(u=Depends(auth.current_user)):
    rows = run("SELECT * FROM datasets WHERE user_id=? ORDER BY id DESC", (u["id"],), "all")
    return [{**r, "is_active": bool(r["is_active"])} for r in rows]

@app.post("/api/datasets/upload")
async def upload(name: str = Form(""), sales_file: UploadFile = File(...), stock_file: UploadFile = File(...),
                 u=Depends(auth.current_user)):
    sales = read_any(await sales_file.read(), sales_file.filename)
    stock = read_any(await stock_file.read(), stock_file.filename)
    return create_dataset(u["id"], name.strip() or f"Upload {date.today()}", sales, stock)

@app.post("/api/datasets/sample")
def sample(u=Depends(auth.current_user)):
    return create_dataset(u["id"], "Sample data", pd.read_csv(SAMPLE / "sales.csv"), pd.read_csv(SAMPLE / "stock.csv"))

@app.post("/api/datasets/{did}/activate")
def activate(did: int, u=Depends(auth.current_user)):
    owned(u["id"], did)
    run("UPDATE datasets SET is_active=CASE WHEN id=? THEN 1 ELSE 0 END WHERE user_id=?", (did, u["id"]))
    return {"ok": True}

@app.delete("/api/datasets/{did}")
def delete(did: int, u=Depends(auth.current_user)):
    ds = owned(u["id"], did)
    run("DELETE FROM datasets WHERE id=?", (did,))
    shutil.rmtree(folder(u["id"], did), ignore_errors=True)
    CACHE.pop((u["id"], did), None)
    if ds["is_active"]:
        last = run("SELECT id FROM datasets WHERE user_id=? ORDER BY id DESC LIMIT 1", (u["id"],), "one")
        if last:
            run("UPDATE datasets SET is_active=1 WHERE id=?", (last["id"],))
    return {"ok": True}

# ---------- analytics ----------
@app.get("/api/products")
def products(u=Depends(auth.current_user)):
    return [{"sku": k, "product": v} for k, v in an.names(need(u["id"])[0]).items()]

@app.get("/api/analytics/summary")
def summary(u=Depends(auth.current_user)):
    s, st = need(u["id"])
    return an.summary(s, st)

@app.get("/api/analytics/monthly")
def monthly(sku: str = "ALL", u=Depends(auth.current_user)):
    return an.monthly(need(u["id"])[0], sku)

@app.get("/api/analytics/top-products")
def top_products(n: int = 10, u=Depends(auth.current_user)):
    return an.top_products(need(u["id"])[0], min(n, 50))

@app.get("/api/analytics/inventory")
def inventory(u=Depends(auth.current_user)):
    s, st = need(u["id"])
    return an.inventory(s, st)

# ---------- forecast and report ----------
class ForecastReq(BaseModel):
    sku: str = "ALL"
    horizon: str = "month"  # "week" or "month"

@app.post("/api/forecast")
def forecast(req: ForecastReq, u=Depends(auth.current_user)):
    s, st = need(u["id"])
    try:
        return fc.forecast(s, st, req.sku, 7 if req.horizon == "week" else 30)
    except ValueError as e:
        raise HTTPException(400, str(e))

def report_items(s, st, limit=50):
    inv = {i["sku"]: i for i in an.inventory(s, st)}
    owners = dict(zip(st.sku, st.owner_email.fillna(""))) if "owner_email" in st else {}
    items, skipped = [], []
    for t in an.top_products(s, limit):  # best sellers first keeps it fast
        try:
            r = fc.forecast(s, st, t["sku"], 30)
        except ValueError:
            skipped.append(t["sku"])
            continue
        stk = r["stock"] or {}
        items.append({"sku": t["sku"], "product": t["product"], "forecast_30d": r["total"], "model": r["model"],
                      "wape": r["wape"], "current_stock": stk.get("current"), "days_left": stk.get("days_left"),
                      "lead_time_days": stk.get("lead_time_days"), "reorder_point": stk.get("reorder_point"),
                      "order_qty": stk.get("order_qty", 0), "status": stk.get("status", "No stock data"),
                      "stock_health": inv.get(t["sku"], {}).get("status"), "owner_email": owners.get(t["sku"], "")})
    rank = {"Urgent": 0, "Reorder soon": 1, "Overstock": 2, "OK": 3}
    items.sort(key=lambda x: rank.get(x["status"], 4))
    return items, skipped

@app.get("/api/report")
def report(u=Depends(auth.current_user)):
    s, st = need(u["id"])
    items, skipped = report_items(s, st)
    return {"summary": an.summary(s, st), "items": items, "skipped": skipped,
            "total_order_qty": sum(i["order_qty"] for i in items),
            "urgent_count": sum(1 for i in items if i["status"] == "Urgent")}

@app.get("/api/automation/reorders")
def automation_reorders(statuses: str = "Urgent,Reorder soon", u=Depends(auth.current_user)):
    """For n8n: products to reorder, grouped by the responsible person's email."""
    s, st = need(u["id"])
    want = {x.strip() for x in statuses.split(",")}
    items, _ = report_items(s, st, 200)
    todo = [i for i in items if i["status"] in want and i["order_qty"] > 0]
    groups, no_owner = {}, []
    for i in todo:
        (groups.setdefault(i["owner_email"], []) if i["owner_email"] else no_owner).append(i)
    return {"date": str(date.today()), "data_until": str(s.date.max().date()), "total_items": len(todo),
            "groups": [{"owner_email": k, "items": v} for k, v in groups.items()], "no_owner": no_owner}
