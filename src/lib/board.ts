// Daily board generation. Deterministic for a given date and library, then
// stored in the database on first request so a mid-day deploy can't change
// the day's map.
import { allPrompts, answerCount, CATEGORIES, parseAnswers, type Category, type Prompt } from "./content";
import type { BoardTile, TileAnswers, TileType } from "./engine";
import { HEXES, HQ, NEIGHBORS, RADIUS } from "./hex";
import { buildIndex, editDistance, normalize } from "./matcher";
import { encode, tileSeed } from "./obfuscate";

export interface StoredTile extends BoardTile {
  promptId: string | null;
  a: string;
}

export interface StoredBoard {
  number: number;
  date: string;
  tiles: StoredTile[];
}

export interface PublicTile extends BoardTile {
  /** Obfuscated { i: AnswerIndex, d: decoys } */
  k: string;
}

export interface PublicBoard {
  number: number;
  date: string;
  tiles: PublicTile[];
}

// ——— Seeded randomness ———
function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(arr: T[], rand: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ——— Layout ———
// Specials per ring. The rim (ring 3) can never be encircled, so putting most of
// the landmarks and fortresses there is what makes a full conquest so hard.
const LAYOUT: Record<number, Partial<Record<TileType, number>>> = {
  1: {},
  2: { landmark: 1, fortress: 1, caravan: 2 },
  3: { landmark: 5, fortress: 3, supply: 1 },
};

function layoutTypes(rand: () => number): TileType[] {
  for (let attempt = 0; attempt < 500; attempt++) {
    const types: TileType[] = HEXES.map((h) => (h.id === HQ ? "hq" : "standard"));
    for (const ring of [1, 2, 3]) {
      const ids = shuffle(HEXES.filter((h) => h.ring === ring).map((h) => h.id), rand);
      let k = 0;
      for (const [type, n] of Object.entries(LAYOUT[ring]) as [TileType, number][]) {
        for (let i = 0; i < n; i++) types[ids[k++]] = type;
      }
    }
    // No two landmarks or two fortresses side by side.
    const clash = HEXES.some((h) =>
      (types[h.id] === "landmark" || types[h.id] === "fortress" || types[h.id] === "caravan") && NEIGHBORS[h.id].some((n) => types[n] === types[h.id]),
    );
    if (!clash) return types;
  }
  throw new Error("Could not lay out board");
}

// ——— Prompt assignment ———
const MAX_PER_CATEGORY = 4;

function poolFor(type: TileType, ring: number, p: Prompt): boolean {
  const n = answerCount(p);
  switch (type) {
    case "landmark":
      return p.d === 3;
    case "fortress":
      return p.d <= 2 && n >= 15;
    case "caravan":
      return p.d <= 2 && n >= 10;
    case "hq":
      return false;
    default:
      if (ring === 1) return p.d === 1 && n >= 8;
      if (ring === 2) return p.d <= 2 && n >= 5;
      return p.d === 2 || (p.d === 1 && n < 40);
  }
}

/** Extra answers approved in the admin page: promptId → list of { answer, aliasOf }. */
export type Extras = Record<string, { answer: string; aliasOf: string | null }[]>;

/** Merges approved extra answers into a prompt's answer string. */
export function withExtras(a: string, extras: Extras[string] | undefined): string {
  if (!extras?.length) return a;
  const entries = a.split(";").map((e) => e.trim());
  for (const { answer, aliasOf } of extras) {
    const i = aliasOf ? entries.findIndex((e) => e.split("|").some((x) => normalize(x) === normalize(aliasOf))) : -1;
    if (i >= 0) entries[i] += `|${answer}`;
    else entries.push(answer);
  }
  return entries.join("; ");
}

// How many unused prompts each kind of tile needs before the pool counts as
// "full enough" to keep excluding older days (with headroom for the category
// and adjacency rules).
const POOL_NEEDS: [TileType, number, number][] = [
  ["landmark", 0, 8],
  ["fortress", 0, 6],
  ["caravan", 2, 4],
  ["standard", 1, 9],
  ["standard", 3, 30],
];

function poolsHaveRoom(exclude: ReadonlySet<string>): boolean {
  const free = allPrompts().filter((p) => !exclude.has(p.id));
  if (free.length < 50) return false;
  return POOL_NEEDS.every(([type, ring, need]) => free.filter((p) => poolFor(type, ring, p)).length >= need);
}

/**
 * Prompts to avoid for a new board: everything used on the most recent days,
 * going back as far as the library allows. Prompts come back in the order they
 * were last used (oldest first) once the library has been cycled through.
 * `recent` is newest first: one list of prompt ids per day.
 */
export function rotationExclude(recent: string[][]): Set<string> {
  const exclude = new Set<string>();
  for (const day of recent) {
    const next = new Set([...exclude, ...day]);
    if (!poolsHaveRoom(next)) break;
    day.forEach((id) => exclude.add(id));
  }
  return exclude;
}

export function generateBoard(date: string, number: number, exclude: ReadonlySet<string> = new Set(), extras: Extras = {}): StoredBoard {
  const rand = rng(hashString(`landgrab:${date}`));
  const types = layoutTypes(rand);
  const prompts = shuffle(allPrompts(), rand).map((p) => (extras[p.id] ? { ...p, a: withExtras(p.a, extras[p.id]) } : p));
  const used = new Set<string>();
  const catCount: Partial<Record<Category, number>> = {};
  const tileCat: (Category | null)[] = Array(HEXES.length).fill(null);
  const chosen: (Prompt | null)[] = Array(HEXES.length).fill(null);

  // Hardest constraints first: landmarks, fortresses, then outward from the centre.
  const order = HEXES.map((h) => h.id)
    .filter((id) => id !== HQ)
    .sort((a, b) => {
      const rank = (id: number) => (types[id] === "landmark" ? 0 : types[id] === "fortress" ? 1 : types[id] === "caravan" ? 2 : 3);
      return rank(a) - rank(b) || HEXES[a].ring - HEXES[b].ring || a - b;
    });

  for (const id of order) {
    const ring = HEXES[id].ring;
    const fits = (p: Prompt, strict: number) => {
      if (used.has(p.id) || !poolFor(types[id], ring, p)) return false;
      if (strict >= 1 && exclude.has(p.id)) return false;
      if (strict >= 2 && (catCount[p.cat] ?? 0) >= MAX_PER_CATEGORY) return false;
      if (strict >= 3 && NEIGHBORS[id].some((n) => tileCat[n] === p.cat)) return false;
      if (strict >= 3 && ring === 1 && HEXES.some((h) => h.ring === 1 && tileCat[h.id] === p.cat)) return false;
      return true;
    };
    let pick: Prompt | undefined;
    for (let strict = 3; strict >= 0 && !pick; strict--) pick = prompts.find((p) => fits(p, strict));
    if (!pick) throw new Error(`No prompt available for tile ${id} (${types[id]})`);
    used.add(pick.id);
    chosen[id] = pick;
    tileCat[id] = pick.cat;
    catCount[pick.cat] = (catCount[pick.cat] ?? 0) + 1;
  }

  return {
    number,
    date,
    tiles: HEXES.map((h) => {
      const p = chosen[h.id];
      return {
        id: h.id,
        type: types[h.id],
        cat: p?.cat ?? null,
        q: p?.q ?? "",
        need: types[h.id] === "fortress" ? 3 : types[h.id] === "caravan" ? 2 : types[h.id] === "hq" ? 0 : 1,
        promptId: p?.id ?? null,
        a: p?.a ?? "",
      };
    }),
  };
}

// ——— Answers ———
let globalSpellings: Map<number, string[]> | null = null;
function spellingsByLength(): Map<number, string[]> {
  if (!globalSpellings) {
    const all = new Set<string>();
    for (const p of allPrompts()) for (const e of parseAnswers(p.a)) for (const s of e) all.add(normalize(s));
    globalSpellings = new Map();
    for (const s of all) {
      if (s.length < 5) continue;
      const list = globalSpellings.get(s.length) ?? [];
      list.push(s);
      globalSpellings.set(s.length, list);
    }
  }
  return globalSpellings;
}

function within(a: string, b: string, max: number): boolean {
  return editDistance(a, b, max) <= max;
}

/** Answer index plus "decoys": real answers elsewhere in the library that are a typo away from this tile's answers. */
const answerCache = new Map<string, TileAnswers>();
export function tileAnswers(a: string): TileAnswers {
  const hit = answerCache.get(a);
  if (hit) return hit;
  const result = computeTileAnswers(a);
  answerCache.set(a, result);
  return result;
}

function computeTileAnswers(a: string): TileAnswers {
  const index = buildIndex(parseAnswers(a));
  const own = new Set(index.flat());
  const byLen = spellingsByLength();
  const decoys = new Set<string>();
  for (const s of own) {
    if (s.length < 5) continue;
    const max = s.length >= 9 ? 2 : 1;
    for (let L = s.length - max; L <= s.length + max; L++) {
      for (const g of byLen.get(L) ?? []) {
        if (!own.has(g) && !decoys.has(g) && within(s, g, g.length >= 9 ? 2 : 1)) decoys.add(g);
      }
    }
  }
  return { index, decoys: [...decoys] };
}

export function encodeAnswers(a: string, number: number, tile: number): string {
  const { index, decoys } = tileAnswers(a);
  return encode({ i: index, d: decoys }, tileSeed(number, tile));
}

export function toPublic(board: StoredBoard): PublicBoard {
  return {
    number: board.number,
    date: board.date,
    tiles: board.tiles.map((t) => ({
      id: t.id,
      type: t.type,
      cat: t.cat,
      q: t.q,
      need: t.need,
      k: t.a ? encodeAnswers(t.a, board.number, t.id) : "",
    })),
  };
}

export function categoryLabel(cat: string | null): string {
  return cat && cat in CATEGORIES ? CATEGORIES[cat as Category].label : "";
}

export const BOARD_RADIUS = RADIUS;
