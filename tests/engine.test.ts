import { describe, expect, it } from "vitest";
import { generateBoard, rotationExclude, tileAnswers, toPublic, withExtras } from "@/lib/board";
import { allPrompts, parseAnswers } from "@/lib/content";
import { applyMove, enclosedTiles, initialState, replay, RULES, summarize, type Claim, type GameState, type Move } from "@/lib/engine";
import { HEXES, HQ, NEIGHBORS, TILE_COUNT, isEdge } from "@/lib/hex";
import { buildIndex, matchAnswer } from "@/lib/matcher";
import { decode, tileSeed } from "@/lib/obfuscate";

const board = generateBoard("2026-12-09", 1);
const answers = board.tiles.map((t) => (t.a ? tileAnswers(t.a) : { index: [], decoys: [] }));
const ans = (i: number) => answers[i];
/** A correct answer for a tile (the k-th entry's first spelling). */
const right = (tile: number, k = 0) => parseAnswers(board.tiles[tile].a)[k][0];

function play(moves: Move[]) {
  let s = initialState();
  const outcomes = [];
  for (const m of moves) {
    const r = applyMove(board.tiles, ans, s, m);
    s = r.state;
    outcomes.push(r.outcome);
  }
  return { s, outcomes };
}

/** Claims every tile in `ids` (answering fortresses three times). */
function conquer(ids: number[], start: GameState = initialState(), t0 = 0) {
  let s = start;
  let t = t0;
  for (const id of ids) {
    if (s.claims[id] !== 0) continue;
    const need = board.tiles[id].need;
    for (let k = 0; k < need; k++) s = applyMove(board.tiles, ans, s, { tile: id, text: right(id, k), t: (t += 100) }).state;
  }
  return s;
}

describe("hex grid", () => {
  it("has 37 tiles with HQ in the middle and 18 on the rim", () => {
    expect(TILE_COUNT).toBe(37);
    expect(HEXES[HQ].ring).toBe(0);
    expect(HEXES.filter((h) => isEdge(h.id))).toHaveLength(18);
    expect(NEIGHBORS[HQ]).toHaveLength(6);
  });
});

describe("matcher", () => {
  const idx = buildIndex([["United States", "USA"], ["Zambia"], ["New Zealand"], ["The Office"], ["Penguin"]]);
  it("ignores case, punctuation, spacing and leading articles", () => {
    expect(matchAnswer("usa", idx)).toBe(0);
    expect(matchAnswer("  united   STATES ", idx)).toBe(0);
    expect(matchAnswer("newzealand", idx)).toBe(2);
    expect(matchAnswer("office", idx)).toBe(3);
    expect(matchAnswer("the office", idx)).toBe(3);
  });
  it("accepts simple plurals and small typos in longer answers", () => {
    expect(matchAnswer("penguins", idx)).toBe(4);
    expect(matchAnswer("new zeland", idx)).toBe(2);
    expect(matchAnswer("Zambai", idx)).toBe(1);
  });
  it("rejects a real but different answer that is one letter off", () => {
    expect(matchAnswer("Gambia", idx, ["gambia"])).toBe(-1);
    expect(matchAnswer("Gambia", idx)).toBe(1); // without the decoy list it would slip through
  });
  it("accepts answers with or without a generic last word", () => {
    const snakes = buildIndex([["Garter snake"], ["Python"], ["Rattlesnake"], ["Black mamba"]]);
    expect(matchAnswer("garter", snakes)).toBe(0);
    expect(matchAnswer("garther", snakes)).toBe(0);
    expect(matchAnswer("python snake", snakes)).toBe(1);
    expect(matchAnswer("rattlesnake", snakes)).toBe(2);
    expect(matchAnswer("black", snakes)).toBe(-1);
  });
  it("is strict on short answers", () => {
    const short = buildIndex([["Iran"], ["Peru"]]);
    expect(matchAnswer("Iraq", short)).toBe(-1);
  });
  it("finds library decoys automatically", () => {
    const p = allPrompts().find((x) => x.id === "geo-border-tanzania")!;
    expect(tileAnswers(p.a).decoys).toContain("gambia");
  });
});

describe("board generation", () => {
  it("is deterministic and well formed", () => {
    expect(generateBoard("2026-12-09", 1)).toEqual(board);
    const count = (t: string) => board.tiles.filter((x) => x.type === t).length;
    expect(count("hq")).toBe(1);
    expect(count("landmark")).toBe(6);
    expect(count("fortress")).toBe(4);
    expect(count("supply")).toBe(1);
    expect(count("caravan")).toBe(2);
    expect(new Set(board.tiles.map((t) => t.promptId).filter(Boolean)).size).toBe(36);
  });
  it("puts most specials on the rim", () => {
    const rimSpecials = board.tiles.filter((t) => isEdge(t.id) && (t.type === "landmark" || t.type === "fortress"));
    expect(rimSpecials).toHaveLength(8);
  });
  it("avoids prompts from recent days", () => {
    const exclude = new Set(board.tiles.map((t) => t.promptId!).filter(Boolean));
    const next = generateBoard("2026-12-10", 2, exclude);
    expect(next.tiles.filter((t) => t.promptId && exclude.has(t.promptId))).toHaveLength(0);
  });
  it("rotation excludes as many recent days as the library allows", () => {
    const days: string[][] = [];
    let ex = new Set<string>();
    for (let i = 0; i < 16; i++) {
      const d = new Date(Date.UTC(2026, 11, 10 + i)).toISOString().slice(0, 10);
      ex = rotationExclude([...days].reverse());
      const b = generateBoard(d, i + 2, ex);
      const ids = b.tiles.map((t) => t.promptId!).filter(Boolean);
      expect(ids.filter((id) => ex.has(id))).toHaveLength(0);
      days.push(ids);
    }
    expect(ex.size).toBeGreaterThanOrEqual(36 * 10);
  }, 120_000);
  it("merges approved extra answers, as new answers or as spellings", () => {
    const a = "Garter snake; Python";
    expect(withExtras(a, [{ answer: "Garden snake", aliasOf: "garter snake" }, { answer: "Asp", aliasOf: null }])).toBe("Garter snake|Garden snake; Python; Asp");
  });
  it("public answers decode back to the same index and contain no plain text", () => {
    const pub = toPublic(board);
    const t = pub.tiles.find((x) => x.type === "standard")!;
    expect(t.k).not.toContain(right(t.id).slice(0, 4));
    const decoded = decode<{ i: string[][]; d: string[] }>(t.k, tileSeed(1, t.id));
    expect(decoded.i).toEqual(answers[t.id].index);
  });
});

describe("rules", () => {
  const ring1 = NEIGHBORS[HQ];
  const ring2 = HEXES.filter((h) => h.ring === 2).map((h) => h.id);

  it("only allows tiles bordering your land", () => {
    const far = HEXES.find((h) => h.ring === 3)!.id;
    const { outcomes } = play([{ tile: far, text: right(far), t: 100 }]);
    expect(outcomes[0]).toMatchObject({ kind: "ignored", reason: "unavailable" });
  });

  it("captures with a correct answer and costs 3 seconds for a wrong one", () => {
    const a = ring1[0];
    const { s, outcomes } = play([
      { tile: a, text: "zzzz not an answer", t: 100 },
      { tile: a, text: "zzzz not an answer", t: 200 },
      { tile: a, text: right(a), t: 300 },
    ]);
    expect(outcomes.map((o) => o.kind)).toEqual(["wrong", "repeat", "captured"]);
    expect(s.penaltyMs).toBe(RULES.wrongPenaltyMs);
    expect(s.claims[a]).toBe(2);
    expect(s.score).toBe(100);
  });

  it("needs three different answers for a fortress", () => {
    const f = board.tiles.find((t) => t.type === "fortress" && HEXES[t.id].ring === 2)!.id;
    const path = ring1.find((n) => NEIGHBORS[n].includes(f))!;
    let s = conquer([path]);
    const step = (text: string, t: number) => {
      const r = applyMove(board.tiles, ans, s, { tile: f, text, t });
      s = r.state;
      return r.outcome;
    };
    expect(step(right(f, 0), 1000)).toMatchObject({ kind: "progress", found: 1 });
    expect(step(right(f, 0), 1100)).toMatchObject({ kind: "repeat", reason: "used" });
    expect(step(right(f, 1), 1200)).toMatchObject({ kind: "progress", found: 2 });
    expect(step(right(f, 2), 1300)).toMatchObject({ kind: "captured", points: 400 });
  });

  it("pays a caravan's +10s only after two different answers", () => {
    const car = board.tiles.find((t) => t.type === "caravan")!.id;
    const path = ring1.find((n) => NEIGHBORS[n].includes(car))!;
    let s = conquer([path]);
    let r = applyMove(board.tiles, ans, s, { tile: car, text: right(car, 0), t: 5000 });
    expect(r.outcome).toMatchObject({ kind: "progress", found: 1, need: 2 });
    expect(r.state.bonusMs).toBe(0);
    s = r.state;
    r = applyMove(board.tiles, ans, s, { tile: car, text: right(car, 1), t: 6000 });
    expect(r.outcome).toMatchObject({ kind: "captured", points: 150, bonusMs: RULES.caravanBonusMs });
  });

  it("encircles enclosed pockets for 150 each, but never rim tiles", () => {
    // Own all of ring 2 except via one ring-1 path: ring 1 pockets get encircled.
    const path = ring1[0];
    const order = [path, ...ring2.sort((a, b) => {
      const reach = (x: number) => NEIGHBORS[x].includes(path) ? 0 : 1;
      return reach(a) - reach(b);
    })];
    // Capture in an order that keeps each tile available.
    let s = initialState();
    let t = 0;
    const todo = new Set(order);
    while (todo.size) {
      const next = [...todo].find((id) => s.claims[id] !== 0 || NEIGHBORS[id].some((n) => s.claims[n] !== 0))!;
      todo.delete(next);
      if (s.claims[next] !== 0) continue;
      s = conquer([next], s, (t += 1000));
    }
    expect(ring1.every((id) => s.claims[id] !== 0)).toBe(true);
    expect(ring1.filter((id) => s.claims[id] === 3).length).toBeGreaterThan(0);
    expect(HEXES.filter((h) => isEdge(h.id)).every((h) => s.claims[h.id] === 0)).toBe(true);
  });

  it("enclosedTiles finds a single surrounded hole", () => {
    const claims = Array<Claim>(TILE_COUNT).fill(0);
    claims[HQ] = 1;
    for (const n of NEIGHBORS[HQ]) claims[n] = 2;
    claims[NEIGHBORS[HQ][0]] = 0;
    for (const id of NEIGHBORS[NEIGHBORS[HQ][0]]) if (claims[id] === 0 && id !== NEIGHBORS[HQ][0]) claims[id] = 2;
    expect(enclosedTiles(claims)).toEqual([NEIGHBORS[HQ][0]]);
  });

  it("awards complete conquest and ends the game", () => {
    const all = HEXES.map((h) => h.id).sort((a, b) => HEXES[a].ring - HEXES[b].ring);
    const s = conquer(all);
    expect(s.complete).toBe(true);
    expect(s.ended).toBe(true);
    const sum = summarize(board.tiles, s);
    expect(sum.territory).toBe(36);
    expect(sum.landmarks).toBe(6);
  });

  it("ignores moves once the clock runs out", () => {
    const a = ring1[0];
    const { outcomes } = play([{ tile: a, text: right(a), t: RULES.baseMs + 1 }]);
    expect(outcomes[0]).toMatchObject({ kind: "ignored", reason: "time" });
  });

  it("wrong answers shorten the clock", () => {
    const a = ring1[0];
    const moves: Move[] = Array.from({ length: 5 }, (_, i) => ({ tile: a, text: `wrong ${i}`, t: 1000 * (i + 1) }));
    moves.push({ tile: a, text: right(a), t: 76_000 }); // 90s − 15s penalty = 75s
    const { outcomes } = play(moves);
    expect(outcomes.at(-1)).toMatchObject({ kind: "ignored", reason: "time" });
  });

  it("replay rejects out-of-order logs", () => {
    expect(() => replay(board.tiles, ans, [{ tile: ring1[0], text: "x", t: 500 }, { tile: ring1[1], text: "y", t: 100 }])).toThrow();
  });
});
