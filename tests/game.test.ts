import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { parseAnswers } from "@/lib/content";
import type { Db } from "@/lib/db";
import type { Move } from "@/lib/engine";
import { finishAttempt, getAttempt, getBoard, leaderboard, setNickname, startAttempt } from "@/lib/game";
import { HQ, NEIGHBORS } from "@/lib/hex";
import { openPglite } from "@/lib/pglite";

const DATE = "2026-12-09";
const T0 = new Date("2026-12-09T15:00:00Z").getTime(); // 10:00 Eastern
let db: Db;

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(T0);
  db = await openPglite();
});
afterAll(() => vi.useRealTimers());

async function goodMoves(n: number): Promise<Move[]> {
  const { board } = await getBoard(db, DATE);
  return NEIGHBORS[HQ].slice(0, n).map((tile, i) => ({ tile, text: parseAnswers(board.tiles[tile].a)[0][0], t: 2000 * (i + 1) }));
}

describe("server game flow", () => {
  it("stores the board once and never ships answers publicly", async () => {
    const a = await getBoard(db, DATE);
    const b = await getBoard(db, DATE);
    expect(a.publicBoard).toEqual(b.publicBoard);
    expect(JSON.stringify(a.publicBoard)).not.toContain('"a":');
  });

  it("starts once, verifies the replay and ranks players", async () => {
    vi.setSystemTime(T0);
    const p1 = randomUUID();
    const p2 = randomUUID();
    const started = await startAttempt(db, p1, DATE);
    await startAttempt(db, p2, DATE);
    vi.setSystemTime(T0 + 5_000);
    expect((await startAttempt(db, p1, DATE)).startedAt).toBe(started.startedAt); // restart doesn't reset the clock

    await expect(finishAttempt(db, p1, DATE, await goodMoves(3))).rejects.toMatchObject({ code: "running" });

    vi.setSystemTime(T0 + 91_000);
    const r1 = (await finishAttempt(db, p1, DATE, await goodMoves(3))).result!;
    expect(r1).toMatchObject({ score: 300, territory: 3, ranked: true, rank: 1, total: 1 });

    const r2 = (await finishAttempt(db, p2, DATE, await goodMoves(1))).result!;
    expect(r2).toMatchObject({ score: 100, rank: 2, total: 2 });

    // Finishing twice returns the stored result.
    const again = (await finishAttempt(db, p1, DATE, [])).result!;
    expect(again.score).toBe(300);
    expect((await getAttempt(db, p1, DATE))!.finished).toBe(true);
  });

  it("rejects moves stamped later than the server clock allows", async () => {
    vi.setSystemTime(T0);
    const p = randomUUID();
    await startAttempt(db, p, DATE);
    vi.setSystemTime(T0 + 10_000);
    const moves = (await goodMoves(1)).map((m) => ({ ...m, t: 60_000 }));
    await expect(finishAttempt(db, p, DATE, moves)).rejects.toMatchObject({ code: "clock" });
  });

  it("keeps late submissions but doesn't rank them", async () => {
    vi.setSystemTime(T0);
    const p = randomUUID();
    await startAttempt(db, p, DATE);
    vi.setSystemTime(T0 + 10 * 60_000);
    const r = (await finishAttempt(db, p, DATE, await goodMoves(6))).result!;
    expect(r.ranked).toBe(false);
    expect(r.rank).toBeNull();
  });

  it("validates nicknames and shows them on the leaderboard", async () => {
    vi.setSystemTime(T0);
    const p = randomUUID();
    await expect(setNickname(db, p, "x")).rejects.toThrow();
    await expect(setNickname(db, p, "<script>")).rejects.toThrow();
    await startAttempt(db, p, DATE);
    expect(await setNickname(db, p, "  Nick   O ")).toBe("Nick O");
    vi.setSystemTime(T0 + 92_000);
    await finishAttempt(db, p, DATE, await goodMoves(6));
    const lb = await leaderboard(db, p, DATE);
    expect(lb.entries[0]).toMatchObject({ name: "Nick O", rank: 1, you: true });
    expect(lb.entries[0].claims).toHaveLength(37);
    expect(lb.entries.find((e) => e.score === 0)).toBeUndefined();
  });
});
