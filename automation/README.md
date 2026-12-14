# n8n automation: daily reorder emails

Every day (default 9 AM) n8n logs in to the StockSense backend, asks which products need a reorder,
and emails each responsible person only their own products.

## Setup (10 minutes)
1. Start the backend (port 8000) and make sure the account you use has an active dataset ("My Data" page).
2. In your stock file add a column `owner_email` (see backend/sample_data/stock.csv). One email per product.
   Products with an empty owner_email go to `admin_email`.
3. n8n: Workflows > Import from file > `stocksense_daily_reorder.n8n.json`.
4. Open the **Config** node and edit: base_url, email, password (your StockSense login), admin_email, from_email.
5. Open the **Send email** node and create an SMTP credential.
   Gmail: host smtp.gmail.com, port 465, SSL on, user = your Gmail, password = a Gmail App Password.
6. Click **Run now (test)**. Check the inbox. Then switch the workflow to **Active**.

## Change schedule
Open the **Every day 9 AM** node: switch to Weeks / Hours, or set a cron expression.

## Notes
- n8n must be able to reach the backend URL. If n8n runs in Docker, `localhost` means the container:
  use `http://host.docker.internal:8000` instead.
- Nothing is sent when no product needs a reorder.
- Endpoint used: `GET /api/automation/reorders?statuses=Urgent,Reorder soon` (needs the login token).
- The password sits in the Config node. For production use a dedicated account for automation.
