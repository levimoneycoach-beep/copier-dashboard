# Copier Dashboard

Read-only web app for eToro copiers: copy positions, holdings, trade history, copy position safety and value over time. Static pages plus Vercel functions in `api/` that call eToro's Public API with GET requests only. It never opens, closes or changes a trade or a copy position.

- Sample data until the settings in `.env.example` are set in Vercel.
- Keys live only in Vercel environment variables. Never commit a key.
- Daily snapshot at 12:00 GMT (`api/snapshot.js`, `vercel.json` cron) writes to Supabase tables `cd_copy_snapshots` and `cd_position_snapshots`.
