// Shared migration runner (plain JS so it can run during the Vercel build
// without a TypeScript toolchain). `query(text, params)` must return rows.
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

export async function migrate(query, { log = () => {} } = {}) {
  await query(`create schema if not exists lg`);
  await query(`create table if not exists lg.schema_migrations (name text primary key, applied_at timestamptz not null default now())`);
  const applied = new Set((await query(`select name from lg.schema_migrations`)).map((r) => r.name));
  const files = readdirSync(join(root, "migrations")).filter((f) => f.endsWith(".sql")).sort();
  for (const f of files) {
    if (applied.has(f)) continue;
    log(`Applying migration ${f}`);
    await query(readFileSync(join(root, "migrations", f), "utf8"));
    await query(`insert into lg.schema_migrations (name) values ($1)`, [f]);
  }
}
