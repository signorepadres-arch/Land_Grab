// The Landgrab rules engine. Pure functions, used by the browser for instant
// feedback and by the server to replay a submitted move log and compute the
// official score. Never put randomness or wall-clock reads in here.
import { HEXES, HQ, NEIGHBORS, TILE_COUNT, hexDistance, isEdge } from "./hex";
import { matchAnswer, normalize, type AnswerIndex } from "./matcher";

export type TileType = "hq" | "standard" | "landmark" | "fortress" | "supply" | "caravan";

export const RULES = {
  baseMs: 90_000,
  wrongPenaltyMs: 3_000,
  supplyBonusMs: 5_000,
  caravanBonusMs: 10_000,
  fortressNeeds: 3,
  caravanNeeds: 2,
  points: {
    standard: 100,
    supply: 100,
    caravan: 150,
    landmark: 250,
    fortress: 400,
    encircled: 150,
    complete: 500,
    perSecondLeft: 10,
  },
} as const;

export interface BoardTile {
  id: number;
  type: TileType;
  cat: string | null;
  q: string;
  need: number;
}

export interface TileAnswers {
  index: AnswerIndex;
  decoys: string[];
}

export interface Move {
  tile: number;
  text: string;
  /** Milliseconds since the clock started. */
  t: number;
}

/** 0 = unclaimed, 1 = headquarters, 2 = answered, 3 = encircled */
export type Claim = 0 | 1 | 2 | 3;

export interface GameState {
  claims: Claim[];
  found: Record<number, number[]>;
  tried: Record<number, string[]>;
  score: number;
  bonusMs: number;
  penaltyMs: number;
  correct: number;
  wrong: number;
  ended: boolean;
  complete: boolean;
  /** Clock time (ms since start) at which the game ended. */
  endT: number | null;
}

export type Outcome =
  | {
      kind: "captured";
      tile: number;
      entry: number;
      points: number;
      bonusMs: number;
      /** Pockets captured by encirclement, each ordered outward from the captured tile. */
      groups: number[][];
      encirclePoints: number;
      complete: boolean;
      completeBonus: number;
    }
  | { kind: "progress"; tile: number; entry: number; found: number; need: number }
  | { kind: "wrong"; tile: number; penaltyMs: number }
  | { kind: "repeat"; tile: number; reason: "used" | "tried" }
  | { kind: "ignored"; reason: "ended" | "unavailable" | "empty" | "time" };

export function initialState(): GameState {
  const claims = Array<Claim>(TILE_COUNT).fill(0);
  claims[HQ] = 1;
  return { claims, found: {}, tried: {}, score: 0, bonusMs: 0, penaltyMs: 0, correct: 0, wrong: 0, ended: false, complete: false, endT: null };
}

export function clockEnd(s: GameState): number {
  return RULES.baseMs + s.bonusMs - s.penaltyMs;
}

export function timeLeft(s: GameState, t: number): number {
  return Math.max(0, clockEnd(s) - t);
}

export function isAvailable(s: GameState, id: number): boolean {
  return s.claims[id] === 0 && NEIGHBORS[id].some((n) => s.claims[n] !== 0);
}

export function availableTiles(s: GameState): number[] {
  return HEXES.filter((h) => isAvailable(s, h.id)).map((h) => h.id);
}

/**
 * Unclaimed tiles that can no longer reach the board's edge through other
 * unclaimed tiles. Edge tiles can never be encircled.
 */
export function enclosedTiles(claims: readonly Claim[]): number[] {
  const reach = new Set<number>();
  const stack = HEXES.filter((h) => isEdge(h.id) && claims[h.id] === 0).map((h) => h.id);
  stack.forEach((id) => reach.add(id));
  while (stack.length) {
    const id = stack.pop()!;
    for (const n of NEIGHBORS[id]) {
      if (claims[n] === 0 && !reach.has(n)) {
        reach.add(n);
        stack.push(n);
      }
    }
  }
  return HEXES.filter((h) => claims[h.id] === 0 && !reach.has(h.id)).map((h) => h.id);
}

function groupsOf(tiles: number[], origin: number): number[][] {
  const left = new Set(tiles);
  const groups: number[][] = [];
  for (const start of tiles) {
    if (!left.has(start)) continue;
    const g: number[] = [];
    const stack = [start];
    left.delete(start);
    while (stack.length) {
      const id = stack.pop()!;
      g.push(id);
      for (const n of NEIGHBORS[id]) {
        if (!left.has(n)) continue;
        left.delete(n);
        stack.push(n);
      }
    }
    g.sort((a, b) => hexDistance(origin, a) - hexDistance(origin, b) || a - b);
    groups.push(g);
  }
  return groups;
}

function clone(s: GameState): GameState {
  return {
    ...s,
    claims: [...s.claims],
    found: Object.fromEntries(Object.entries(s.found).map(([k, v]) => [k, [...v]])),
    tried: Object.fromEntries(Object.entries(s.tried).map(([k, v]) => [k, [...v]])),
  };
}

/** Marks the game over if the clock has run out by time `t`. */
export function tick(s: GameState, t: number): GameState {
  if (s.ended || t < clockEnd(s)) return s;
  return { ...s, ended: true, endT: clockEnd(s) };
}

export function applyMove(
  board: readonly BoardTile[],
  answers: (tile: number) => TileAnswers,
  prev: GameState,
  move: Move,
): { state: GameState; outcome: Outcome } {
  if (prev.ended) return { state: prev, outcome: { kind: "ignored", reason: "ended" } };
  const timed = tick(prev, move.t);
  if (timed.ended) return { state: timed, outcome: { kind: "ignored", reason: "time" } };
  const { tile } = move;
  if (!Number.isInteger(tile) || tile < 0 || tile >= TILE_COUNT || !isAvailable(prev, tile)) {
    return { state: prev, outcome: { kind: "ignored", reason: "unavailable" } };
  }
  const norm = normalize(move.text);
  if (!norm) return { state: prev, outcome: { kind: "ignored", reason: "empty" } };

  const s = clone(prev);
  const spec = board[tile];
  const { index, decoys } = answers(tile);
  const entry = matchAnswer(move.text, index, decoys);

  if (entry < 0) {
    const tried = (s.tried[tile] ??= []);
    if (tried.includes(norm)) return { state: prev, outcome: { kind: "repeat", tile, reason: "tried" } };
    tried.push(norm);
    s.wrong++;
    s.penaltyMs += RULES.wrongPenaltyMs;
    return { state: tick(s, move.t), outcome: { kind: "wrong", tile, penaltyMs: RULES.wrongPenaltyMs } };
  }

  const found = (s.found[tile] ??= []);
  if (found.includes(entry)) return { state: prev, outcome: { kind: "repeat", tile, reason: "used" } };
  found.push(entry);
  s.correct++;
  const need = spec.type === "fortress" ? RULES.fortressNeeds : spec.type === "caravan" ? RULES.caravanNeeds : 1;
  if (found.length < need) {
    return { state: s, outcome: { kind: "progress", tile, entry, found: found.length, need } };
  }

  s.claims[tile] = 2;
  const points = RULES.points[spec.type === "hq" ? "standard" : spec.type];
  const bonusMs = spec.type === "supply" ? RULES.supplyBonusMs : spec.type === "caravan" ? RULES.caravanBonusMs : 0;
  s.bonusMs += bonusMs;
  s.score += points;

  const enclosed = enclosedTiles(s.claims);
  for (const id of enclosed) s.claims[id] = 3;
  const encirclePoints = enclosed.length * RULES.points.encircled;
  s.score += encirclePoints;

  let completeBonus = 0;
  const complete = s.claims.every((c) => c !== 0);
  if (complete) {
    completeBonus = RULES.points.complete + RULES.points.perSecondLeft * Math.floor(timeLeft(s, move.t) / 1000);
    s.score += completeBonus;
    s.complete = true;
    s.ended = true;
    s.endT = move.t;
  }
  return {
    state: s,
    outcome: { kind: "captured", tile, entry, points, bonusMs, groups: groupsOf(enclosed, tile), encirclePoints, complete, completeBonus },
  };
}

export interface ReplayResult {
  state: GameState;
  /** Wrong answers, for reviewing answers the database may be missing. */
  misses: { tile: number; text: string }[];
  lastT: number;
}

/**
 * Replays a move log from the start. Moves must be in time order; anything
 * after the game ended (clock out or full conquest) is ignored.
 */
export function replay(board: readonly BoardTile[], answers: (tile: number) => TileAnswers, moves: readonly Move[], endAt?: number): ReplayResult {
  let state = initialState();
  const misses: { tile: number; text: string }[] = [];
  let lastT = 0;
  for (const m of moves) {
    if (!Number.isFinite(m.t) || m.t < lastT) throw new Error("Moves are out of order.");
    lastT = m.t;
    const r = applyMove(board, answers, state, m);
    state = r.state;
    if (r.outcome.kind === "wrong") misses.push({ tile: m.tile, text: m.text.slice(0, 80) });
    if (state.ended) break;
  }
  if (endAt !== undefined) state = tick(state, endAt);
  return { state, misses, lastT };
}

export interface Summary {
  score: number;
  territory: number;
  answered: number;
  encircled: number;
  landmarks: number;
  landmarksTotal: number;
  fortresses: number;
  correct: number;
  wrong: number;
  accuracy: number;
  complete: boolean;
}

export function summarize(board: readonly BoardTile[], s: GameState): Summary {
  const owned = (id: number) => s.claims[id] === 2 || s.claims[id] === 3;
  const count = (f: (id: number) => boolean) => HEXES.filter((h) => f(h.id)).length;
  return {
    score: s.score,
    territory: count((id) => owned(id)),
    answered: count((id) => s.claims[id] === 2),
    encircled: count((id) => s.claims[id] === 3),
    landmarks: count((id) => owned(id) && board[id].type === "landmark"),
    landmarksTotal: count((id) => board[id].type === "landmark"),
    fortresses: count((id) => owned(id) && board[id].type === "fortress"),
    correct: s.correct,
    wrong: s.wrong,
    accuracy: s.correct + s.wrong === 0 ? 0 : Math.round((100 * s.correct) / (s.correct + s.wrong)),
    complete: s.complete,
  };
}
