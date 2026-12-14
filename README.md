# StockSense: Smart Inventory and Demand Forecasting

- `backend/`  FastAPI (Python): login, per-user datasets, analytics, forecasting, report
- `frontend/` React + Vite: bright UI with sidebar (Sales, Inventory Stock, Demand Forecast, Report, My Data)

Run two terminals: backend on port 8000 and frontend on port 5173. Open http://localhost:5173, create an account, click "Use sample data".
- `automation/`  n8n workflow: daily forecast check and reorder emails to the responsible person (see automation/README.md)
