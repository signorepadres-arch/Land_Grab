// Runs before `next build`. Applies pending migrations when a database is
// configured; otherwise skips (local dev uses an embedded database).
import postgres from "postgres";
import { migrate } from "./migrate-core.mjs";

const url = process.env.POSTGRES_URL_NON_POOLING || process.env.DATABASE_URL_UNPOOLED || process.env.POSTGRES_URL || process.env.DATABASE_URL;

if (!url) {
  if (process.env.VERCEL_ENV === "production") {
    console.error("[migrate] No database connection string found. Connect Supabase to this Vercel project (see README).");
    process.exit(1);
  }
  console.log("[migrate] No database configured; skipping (local dev uses an embedded database).");
  process.exit(0);
}

const sql = postgres(url, { prepare: false, max: 1, onnotice: () => {} });
const query = async (text, params = []) => sql.unsafe(text, params);
try {
  await migrate(query, { log: (m) => console.log("[migrate]", m) });
  console.log("[migrate] Database is up to date.");
} catch (e) {
  console.error("[migrate] Failed:", e.message);
  process.exitCode = 1;
} finally {
  await sql.end({ timeout: 5 });
}
