# Backend (FastAPI + SQLite)

    pip install -r requirements.txt
    python -m uvicorn main:app --reload --port 8000

API docs: http://localhost:8000/docs
- Login/register with email + password (bcrypt hash, JWT token, 24 h)
- Every user has private datasets: `DATA_DIR/<user_id>/<dataset_id>/sales.csv, stock.csv`
- Users and dataset list live in `DATA_DIR/app.db` (default `backend/data/`)
- Optional env vars: see `.env.example` (SECRET_KEY, DATA_DIR, ALLOWED_ORIGINS)

Stock CSV can also have `owner_email` (who gets the reorder email). n8n uses GET /api/automation/reorders.
