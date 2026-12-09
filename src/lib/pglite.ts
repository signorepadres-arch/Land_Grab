// Embedded Postgres (PGlite) for local development and tests only.
import type { Db, Query } from "./db";
// Plain JS module shared with the build-time migration script.
import { migrate } from "../../scripts/migrate-core.mjs";

export async function openPglite(dir?: string): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  if (dir) {
    const { mkdirSync } = await import("node:fs");
    mkdirSync(dir, { recursive: true });
  }
  const pg = dir ? new PGlite(dir) : new PGlite();
  // Serialize access: PGlite is single-connection.
  let chain: Promise<unknown> = Promise.resolve();
  const lock = <T>(fn: () => Promise<T>): Promise<T> => {
    const next = chain.then(fn, fn);
    chain = next.catch(() => {});
    return next;
  };
  const raw = (runner: { query: typeof pg.query; exec: typeof pg.exec }): Query =>
    (async (text: string, params: unknown[] = []) => {
      if (params.length === 0 && /;\s*\S/.test(text)) {
        const res = await runner.exec(text);
        return (res.at(-1)?.rows ?? []) as never;
      }
      return (await runner.query(text, params)).rows as never;
    }) as Query;
  const direct = raw(pg);
  await migrate(direct);
  return {
    kind: "pglite",
    query: ((text: string, params?: unknown[]) => lock(() => direct(text, params))) as Query,
    tx: (fn) => lock(() => pg.transaction((t) => fn(raw(t as never))) as never),
  };
}
