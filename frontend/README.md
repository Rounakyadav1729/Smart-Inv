# Frontend (React + Vite)

    npm install
    npm run dev        # http://localhost:5173

Start the backend first (see ../backend/README.md). Calls go to `/api` and Vite proxies them to port 8000.
Pages (sidebar): Sales, Inventory Stock, Demand Forecast, Report, My Data. Login/Register before that.
Different backend URL: create `.env` with `VITE_API_URL=https://your-backend`.
