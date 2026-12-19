/* Storage for the daily snapshots: a Postgres database reached through Supabase's REST API.
   Settings (server only): SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY. The tables are in
   snapshot-schema.sql. Without both settings, snapshots and history stay off. */
const BASE = process.env.SUPABASE_URL, KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

function storeEnabled() { return !!(BASE && KEY); }

async function rest(path, opts) {
  const res = await fetch(BASE.replace(/\/$/, "") + "/rest/v1/" + path, Object.assign({}, opts, {
    headers: Object.assign({ apikey: KEY, Authorization: "Bearer " + KEY, "Content-Type": "application/json" }, (opts || {}).headers)
  }));
  if (!res.ok) throw new Error("Database answered " + res.status + " for " + path.split("?")[0]);
  return res.status === 204 || res.status === 201 ? null : res.json();
}

/* Upserts one day's rows, so running the job twice on a day keeps one snapshot. */
async function saveSnapshot(copies, positions) {
  const opts = (rows) => ({ method: "POST", body: JSON.stringify(rows), headers: { Prefer: "resolution=merge-duplicates,return=minimal" } });
  if (copies.length) await rest("cd_copy_snapshots?on_conflict=snapshot_date,mirror_id", opts(copies));
  if (positions.length) await rest("cd_position_snapshots?on_conflict=snapshot_date,position_id", opts(positions));
}

/* Copy values per day, oldest first, from sinceDate (YYYY-MM-DD). */
function readCopyHistory(sinceDate) {
  return rest("cd_copy_snapshots?select=snapshot_date,parent_username,value,invested&snapshot_date=gte." + sinceDate + "&order=snapshot_date.asc", { method: "GET" });
}

module.exports = { storeEnabled, saveSnapshot, readCopyHistory };
