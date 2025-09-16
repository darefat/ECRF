# eCFR Analytics

This project downloads eCFR pages, stores snapshots in SQLite, and provides analysis Application program interface(API) and a React frontend for visualization.

Setup (local development):

1. Install dependencies for backend and frontend:
   npm run install:all
2. Start backend + frontend in parallel:
   npm run dev
3. Open the frontend at http://localhost:5173 (frontend proxies /api to backend at port 3000)

Configuration:

- API key: set ECFR_API_KEY environment variable (default is 'changeme' - change in production)
  Example: ECFR_API_KEY=supersecret npm start

Build for production:

1. Build frontend assets:
   npm run build
2. Start backend (which will serve the built frontend from public/):
   ECFR_API_KEY=... npm start

Scheduled automatic fetching:

- Use the Schedules API (protected by API key) to add cron-based fetch jobs.
  - POST /api/schedules { agency, title, url, cron_expr }
  - GET /api/schedules
  - PUT /api/schedules/:id
  - DELETE /api/schedules/:id

The server runs an in-process scheduler (node-cron) and reloads schedules every minute. For high scale or reliability, migrate scheduling to an external worker or job queue.

Fetch examples are in `scripts/fetch_all.js`.

Metrics implemented:
- Word count
- Unique word count
- Lexical diversity (unique/total)
- Jaccard similarity between consecutive snapshots (custom change metric)
- SHA-256 checksum per snapshot
- Readability (Flesch reading ease)
- N-gram drift (1 - Jaccard on 3-grams)
- Topics (top frequent words)

Security:
- All write APIs (fetch trigger, schedules CRUD) require an API key via header `x-api-key` or query param `api_key`.

