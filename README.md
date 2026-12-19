# Copy Dashboard

Read-only web app for eToro copiers: copy positions, holdings, trade history, copy position safety and value over time. Static pages plus Vercel functions in `api/` that call eToro's Public API with GET requests only. It never opens, closes or changes a trade or a copy position.

- Sample data until the settings in `.env.example` are set in Vercel.
- Keys live only in Vercel environment variables. Never commit a key.
- Daily snapshot at 12:00 GMT (`api/snapshot.js`, `vercel.json` cron) writes to Supabase tables `cd_copy_snapshots` and `cd_position_snapshots`.

## Sign in with eToro
Set `ETORO_CLIENT_ID` and `ETORO_CLIENT_SECRET` (from eToro Builders app registration) in Vercel.
Redirect URIs: `https://copydashboard.vercel.app/api/auth/callback` (new address) and `https://copier-dashboard-mu.vercel.app/api/auth/callback` (old address, until the move is done). Scope: `etoro-public:real:read`.
Each signed-in user sees only their own copy positions; visitors who are not signed in see sample data.
