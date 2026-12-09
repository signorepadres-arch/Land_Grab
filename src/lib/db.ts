import "server-only";

// Thin database layer. Production uses Postgres (Supabase) through the
// `postgres` driver. When no connection string is configured in development,
// an in-process PGlite database is used so the game runs without credentials
// (development preview only: data lives in .data/ and is not shared).

export type Query = <T = Record<string, unknown>>(text: string, params?: unknown[]) => Promise<T[]>;

export interface Db {
  query: Query;
  tx<T>(fn: (q: Query) => Promise<T>): Promise<T>;
  kind: "postgres" | "pglite";
}

declare global {
  var __lgDb: Promise<Db> | undefined;
}

export function connectionString(): string | undefined {
  return process.env.POSTGRES_URL || process.env.DATABASE_URL || undefined;
}

async function createDb(): Promise<Db> {
  const url = connectionString();
  if (url) {
    const { default: postgres } = await import("postgres");
    // prepare:false keeps us compatible with Supabase's transaction pooler.
    const sql = postgres(url, { prepare: false, max: 3, idle_timeout: 20, connect_timeout: 10 });
    const run = (s: typeof sql) =>
      (async (text: string, params: unknown[] = []) =>
        (await s.unsafe(text, params as never[])) as unknown as Record<string, unknown>[]) as Query;
    return {
      kind: "postgres",
      query: run(sql),
      tx: (fn) => sql.begin((t) => fn(run(t as unknown as typeof sql))) as never,
    };
  }
  if (process.env.NODE_ENV === "production" && !process.env.LG_ALLOW_PGLITE) {
    throw new Error("Database is not configured. Set POSTGRES_URL (see README).");
  }
  const { openPglite } = await import("./pglite");
  return openPglite(process.env.LG_PGLITE_DIR ?? ".data/pglite");
}

export function getDb(): Promise<Db> {
  if (!globalThis.__lgDb) {
    globalThis.__lgDb = createDb().catch((e) => {
      globalThis.__lgDb = undefined;
      throw e;
    });
  }
  return globalThis.__lgDb;
}
