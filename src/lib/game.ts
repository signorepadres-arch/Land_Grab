import "server-only";
import { encodeAnswers, generateBoard, rotationExclude, tileAnswers, toPublic, withExtras, type Extras, type PublicBoard, type StoredBoard } from "./board";
import type { Db, Query } from "./db";
import { clockEnd, replay, summarize, type Claim, type Move, type Summary, type TileAnswers } from "./engine";
import { TILE_COUNT } from "./hex";
import { allPrompts } from "./content";
import { normalize } from "./matcher";
import { addDays, boardNumber, etDate } from "./time";

export class GameError extends Error {
  constructor(
    message: string,
    public status = 400,
    public code = "bad_request",
  ) {
    super(message);
  }
}

/** Late finishes (tab closed, network down) are kept but not ranked. */
const GRACE_MS = 20_000;
/** Client clocks may run slightly ahead of the server's. */
const CLOCK_SKEW_MS = 2_000;
const MAX_MOVES = 400;
const ROTATION_LOOKBACK_DAYS = 400;
const MEMO_TTL_MS = 60_000;

interface BoardRecord {
  board: StoredBoard;
  answers: TileAnswers[];
  publicBoard: PublicBoard;
}

const memo = new Map<string, BoardRecord & { at: number }>();

export function clearBoardMemo() {
  memo.clear();
}

// Some drivers return jsonb as text (Supabase's pooler did); accept both.
const json = <T>(v: T | string): T => (typeof v === "string" ? (JSON.parse(v) as T) : v);

export async function loadExtras(q: Query): Promise<Extras> {
  const rows = await q<{ prompt_id: string; answer: string; alias_of: string | null }>(`select prompt_id, answer, alias_of from lg.extra_answers order by created_at`);
  const out: Extras = {};
  for (const r of rows) (out[r.prompt_id] ??= []).push({ answer: r.answer, aliasOf: r.alias_of });
  return out;
}

/** Today's board: read from the database, or generated and stored on first request. */
export async function getBoard(db: Db, date = etDate()): Promise<BoardRecord> {
  const hit = memo.get(date);
  if (hit && Date.now() - hit.at < MEMO_TTL_MS) return hit;
  let rows = await db.query<{ data: StoredBoard & { answers: TileAnswers[] }; public_data: PublicBoard }>(
    `select data, public_data from lg.boards where puzzle_date = $1`,
    [date],
  );
  if (!rows.length) {
    const recent = await db.query<{ ids: string[] }>(
      `select array(select t->>'promptId' from jsonb_array_elements(data->'tiles') t where t->>'promptId' is not null) as ids
         from lg.boards where puzzle_date < $1 and puzzle_date >= $2 order by puzzle_date desc`,
      [date, addDays(date, -ROTATION_LOOKBACK_DAYS)],
    );
    const exclude = rotationExclude(recent.map((r) => r.ids ?? []));
    const board = generateBoard(date, boardNumber(date), exclude, await loadExtras(db.query));
    const answers = board.tiles.map((t) => (t.a ? tileAnswers(t.a) : { index: [], decoys: [] }));
    await db.query(
      `insert into lg.boards (puzzle_date, number, data, public_data) values ($1, $2, $3::text::jsonb, $4::text::jsonb) on conflict do nothing`,
      [date, board.number, JSON.stringify({ ...board, answers }), JSON.stringify(toPublic(board))],
    );
    rows = await db.query(`select data, public_data from lg.boards where puzzle_date = $1`, [date]);
  }
  const { answers, ...board } = json(rows[0].data);
  const record = { board: board as StoredBoard, answers, publicBoard: json(rows[0].public_data), at: Date.now() };
  memo.set(date, record);
  if (memo.size > 4) memo.delete(memo.keys().next().value!);
  return record;
}

export interface AttemptView {
  startedAt: string;
  finished: boolean;
  result: Result | null;
}

export interface Result extends Summary {
  ranked: boolean;
  rank: number | null;
  total: number;
  percentile: number | null;
  claims: Claim[];
}

interface AttemptRow {
  id: string;
  started_at: Date | string;
  finished_at: Date | string | null;
  ranked: boolean;
  score: number | null;
  territory: number | null;
  answered: number | null;
  encircled: number | null;
  landmarks: number | null;
  correct: number | null;
  wrong: number | null;
  complete: boolean;
  claims: number[] | null;
}

async function ensurePlayer(q: Query, playerId: string) {
  await q(`insert into lg.players (id) values ($1) on conflict do nothing`, [playerId]);
}

async function rankOf(q: Query, date: string, score: number) {
  const [{ above, total }] = await q<{ above: string; total: string }>(
    `select count(*) filter (where score > $2) as above, count(*) as total
       from lg.attempts where puzzle_date = $1 and ranked and finished_at is not null`,
    [date, score],
  );
  return { rank: Number(above) + 1, total: Number(total) };
}

async function resultFrom(q: Query, date: string, row: AttemptRow, landmarksTotal: number, fortresses: number): Promise<Result> {
  const score = row.score ?? 0;
  const { rank, total } = row.ranked ? await rankOf(q, date, score) : { rank: null, total: (await rankOf(q, date, score)).total };
  const correct = row.correct ?? 0;
  const wrong = row.wrong ?? 0;
  return {
    score,
    territory: row.territory ?? 0,
    answered: row.answered ?? 0,
    encircled: row.encircled ?? 0,
    landmarks: row.landmarks ?? 0,
    landmarksTotal,
    fortresses,
    correct,
    wrong,
    accuracy: correct + wrong === 0 ? 0 : Math.round((100 * correct) / (correct + wrong)),
    complete: row.complete,
    ranked: row.ranked,
    rank,
    total,
    // Share of ranked players you finished at or above.
    percentile: rank && total ? Math.max(1, Math.round((100 * rank) / total)) : null,
    claims: (row.claims ?? []) as Claim[],
  };
}

function landmarkCount(board: StoredBoard) {
  return board.tiles.filter((t) => t.type === "landmark").length;
}

function fortressesOwned(board: StoredBoard, claims: number[] | null) {
  return board.tiles.filter((t) => t.type === "fortress" && claims && claims[t.id] >= 2).length;
}

export async function getAttempt(db: Db, playerId: string, date: string): Promise<AttemptView | null> {
  const rows = await db.query<AttemptRow>(`select * from lg.attempts where player_id = $1 and puzzle_date = $2`, [playerId, date]);
  if (!rows.length) return null;
  const row = rows[0];
  const { board } = await getBoard(db, date);
  return {
    startedAt: new Date(row.started_at).toISOString(),
    finished: !!row.finished_at,
    result: row.finished_at ? await resultFrom(db.query, date, row, landmarkCount(board), fortressesOwned(board, row.claims)) : null,
  };
}

export async function getNickname(db: Db, playerId: string): Promise<string | null> {
  const rows = await db.query<{ nickname: string | null }>(`select nickname from lg.players where id = $1`, [playerId]);
  return rows[0]?.nickname ?? null;
}

/** Starts today's official attempt (idempotent: the clock starts once). */
export async function startAttempt(db: Db, playerId: string, date: string): Promise<AttemptView> {
  await getBoard(db, date);
  await ensurePlayer(db.query, playerId);
  await db.query(`insert into lg.attempts (player_id, puzzle_date) values ($1, $2) on conflict do nothing`, [playerId, date]);
  return (await getAttempt(db, playerId, date))!;
}

function parseMoves(raw: unknown): Move[] {
  if (!Array.isArray(raw) || raw.length > MAX_MOVES) throw new GameError("Invalid moves.");
  return raw.map((m) => {
    const { tile, text, t } = (m ?? {}) as Record<string, unknown>;
    if (!Number.isInteger(tile) || (tile as number) < 0 || (tile as number) >= TILE_COUNT) throw new GameError("Invalid move.");
    if (typeof text !== "string" || text.length > 80) throw new GameError("Invalid move.");
    if (typeof t !== "number" || !Number.isFinite(t) || t < 0) throw new GameError("Invalid move.");
    return { tile: tile as number, text, t: Math.round(t) };
  });
}

/** Replays the submitted moves on the server and records the official result. */
export async function finishAttempt(db: Db, playerId: string, date: string, rawMoves: unknown): Promise<AttemptView> {
  const moves = parseMoves(rawMoves);
  const { board, answers } = await getBoard(db, date);
  const done = await db.tx(async (q) => {
    const rows = await q<AttemptRow>(`select * from lg.attempts where player_id = $1 and puzzle_date = $2 for update`, [playerId, date]);
    if (!rows.length) throw new GameError("Start the game first.", 409, "not_started");
    const row = rows[0];
    if (row.finished_at) return row;

    const elapsed = Date.now() - new Date(row.started_at).getTime();
    let result;
    try {
      result = replay(board.tiles, (i) => answers[i], moves, elapsed + CLOCK_SKEW_MS);
    } catch {
      throw new GameError("Invalid moves.");
    }
    if (result.lastT > elapsed + CLOCK_SKEW_MS) throw new GameError("Those moves are ahead of the clock.", 400, "clock");
    const { state } = result;
    if (!state.ended && elapsed < clockEnd(state)) throw new GameError("The clock is still running.", 409, "running");
    const endedAt = state.endT ?? clockEnd(state);
    const ranked = elapsed <= endedAt + GRACE_MS;
    const s = summarize(board.tiles, state);
    const [updated] = await q<AttemptRow>(
      `update lg.attempts set finished_at = now(), ranked = $3, score = $4, territory = $5, answered = $6, encircled = $7,
         landmarks = $8, correct = $9, wrong = $10, complete = $11, claims = $12, moves = $13::text::jsonb, misses = $14::text::jsonb
       where player_id = $1 and puzzle_date = $2 returning *`,
      [playerId, date, ranked, s.score, s.territory, s.answered, s.encircled, s.landmarks, s.correct, s.wrong, s.complete, state.claims, JSON.stringify(moves), JSON.stringify(result.misses)],
    );
    return updated;
  });
  return {
    startedAt: new Date(done.started_at).toISOString(),
    finished: true,
    result: await resultFrom(db.query, date, done, landmarkCount(board), fortressesOwned(board, done.claims)),
  };
}

const NAME_RE = /^[\p{L}\p{N} _.\-']{2,18}$/u;

export async function setNickname(db: Db, playerId: string, raw: unknown): Promise<string> {
  const name = typeof raw === "string" ? raw.trim().replace(/\s+/g, " ") : "";
  if (!NAME_RE.test(name)) throw new GameError("Use 2–18 letters, numbers, spaces or . _ - '");
  await ensurePlayer(db.query, playerId);
  await db.query(`update lg.players set nickname = $2 where id = $1`, [playerId, name]);
  return name;
}

export function fallbackName(playerId: string): string {
  return `Cartographer ${playerId.replace(/-/g, "").slice(-4).toUpperCase()}`;
}

export interface LeaderboardEntry {
  rank: number;
  name: string;
  score: number;
  territory: number;
  encircled: number;
  complete: boolean;
  claims: Claim[];
  you: boolean;
}

export async function leaderboard(db: Db, playerId: string, date: string) {
  const { board, publicBoard } = await getBoard(db, date);
  const rows = await db.query<{ player_id: string; nickname: string | null; score: number; territory: number; encircled: number; complete: boolean; claims: number[] }>(
    `select a.player_id, p.nickname, a.score, a.territory, a.encircled, a.complete, a.claims
       from lg.attempts a join lg.players p on p.id = a.player_id
      where a.puzzle_date = $1 and a.ranked and a.finished_at is not null
      order by a.score desc, a.territory desc, a.finished_at asc
      limit 50`,
    [date],
  );
  let rank = 0;
  let prevScore = Number.POSITIVE_INFINITY;
  const entries: LeaderboardEntry[] = rows.map((r, i) => {
    if (r.score < prevScore) rank = i + 1;
    prevScore = r.score;
    return {
      rank,
      name: r.nickname ?? fallbackName(r.player_id),
      score: r.score,
      territory: r.territory,
      encircled: r.encircled,
      complete: r.complete,
      claims: r.claims as Claim[],
      you: r.player_id === playerId,
    };
  });
  const mine = await getAttempt(db, playerId, date);
  const [{ total }] = await db.query<{ total: string }>(
    `select count(*) as total from lg.attempts where puzzle_date = $1 and ranked and finished_at is not null`,
    [date],
  );
  return {
    date,
    number: board.number,
    types: publicBoard.tiles.map((t) => t.type),
    total: Number(total),
    entries,
    you: mine?.result && mine.result.ranked && !entries.some((e) => e.you)
      ? { rank: mine.result.rank, score: mine.result.score, territory: mine.result.territory, name: (await getNickname(db, playerId)) ?? fallbackName(playerId) }
      : null,
  };
}

/** Accepts today's date or yesterday's (a game started just before midnight). */
export function parseDate(v: unknown): string {
  const today = etDate();
  if (v === undefined || v === null || v === "") return today;
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new GameError("Invalid date.");
  if (v !== today && v !== addDays(today, -1)) throw new GameError("That map isn't available.", 404, "not_found");
  return v;
}

// ——— Admin: reviewing rejected answers ———

export interface MissGroup {
  promptId: string;
  q: string;
  cat: string | null;
  text: string;
  norm: string;
  count: number;
  lastDate: string;
  entries: string[];
}

/** Most common rejected answers over recent days, excluding ones already reviewed. */
export async function missReport(db: Db, days = 14): Promise<MissGroup[]> {
  const today = etDate();
  const boards = await db.query<{ puzzle_date: string | Date; data: StoredBoard | string }>(
    `select puzzle_date, data from lg.boards where puzzle_date >= $1`,
    [addDays(today, -days)],
  );
  const tilesByDate = new Map<string, StoredBoard["tiles"]>();
  for (const b of boards) tilesByDate.set(new Date(b.puzzle_date).toISOString().slice(0, 10), json(b.data).tiles);
  const attempts = await db.query<{ puzzle_date: string | Date; misses: unknown }>(
    `select puzzle_date, misses from lg.attempts where puzzle_date >= $1 and misses is not null`,
    [addDays(today, -days)],
  );
  const reviewed = new Set((await db.query<{ prompt_id: string; norm: string }>(`select prompt_id, norm from lg.miss_reviews`)).map((r) => `${r.prompt_id}|${r.norm}`));
  const groups = new Map<string, MissGroup & { spellings: Map<string, number> }>();
  for (const a of attempts) {
    const date = new Date(a.puzzle_date).toISOString().slice(0, 10);
    const tiles = tilesByDate.get(date);
    if (!tiles) continue;
    for (const m of json(a.misses as { tile: number; text: string }[] | string)) {
      const t = tiles[m.tile];
      if (!t?.promptId) continue;
      const norm = normalize(m.text);
      if (!norm || reviewed.has(`${t.promptId}|${norm}`)) continue;
      const key = `${t.promptId}|${norm}`;
      let g = groups.get(key);
      if (!g) {
        g = { promptId: t.promptId, q: t.q, cat: t.cat, text: m.text.trim(), norm, count: 0, lastDate: date, entries: [], spellings: new Map() };
        groups.set(key, g);
      }
      g.count++;
      if (date > g.lastDate) g.lastDate = date;
      g.spellings.set(m.text.trim(), (g.spellings.get(m.text.trim()) ?? 0) + 1);
    }
  }
  const prompts = new Map(allPrompts().map((p) => [p.id, p]));
  const extras = await loadExtras(db.query);
  return [...groups.values()]
    .map(({ spellings, ...g }) => {
      const p = prompts.get(g.promptId);
      const a = p ? withExtras(p.a, extras[g.promptId]) : "";
      return {
        ...g,
        text: [...spellings.entries()].sort((x, y) => y[1] - x[1])[0][0],
        entries: a.split(";").map((e) => e.split("|")[0].trim()).filter(Boolean),
      };
    })
    .sort((x, y) => y.count - x.count || (x.lastDate < y.lastDate ? 1 : -1))
    .slice(0, 300);
}

/**
 * Accepts a rejected answer: stored for future boards and applied right away to
 * today's and yesterday's boards if they use the prompt.
 */
export async function acceptAnswer(db: Db, promptId: string, answer: string, aliasOf: string | null) {
  const clean = answer.trim().replace(/\s+/g, " ").slice(0, 80);
  if (!clean || !normalize(clean)) throw new GameError("Empty answer.");
  if (!allPrompts().some((p) => p.id === promptId)) throw new GameError("Unknown prompt.");
  await db.query(
    `insert into lg.extra_answers (prompt_id, answer, alias_of) values ($1, $2, $3) on conflict (prompt_id, answer) do update set alias_of = excluded.alias_of`,
    [promptId, clean, aliasOf?.trim() || null],
  );
  await db.query(`insert into lg.miss_reviews (prompt_id, norm, verdict) values ($1, $2, 'accepted') on conflict do nothing`, [promptId, normalize(clean)]);
  const today = etDate();
  for (const date of [today, addDays(today, -1)]) {
    const rows = await db.query<{ data: StoredBoard & { answers: TileAnswers[] } | string; public_data: PublicBoard | string }>(
      `select data, public_data from lg.boards where puzzle_date = $1`,
      [date],
    );
    if (!rows.length) continue;
    const data = json(rows[0].data) as StoredBoard & { answers: TileAnswers[] };
    const pub = json(rows[0].public_data) as PublicBoard;
    let changed = false;
    data.tiles.forEach((t, i) => {
      if (t.promptId !== promptId) return;
      t.a = withExtras(t.a, [{ answer: clean, aliasOf: aliasOf?.trim() || null }]);
      data.answers[i] = tileAnswers(t.a);
      pub.tiles[i].k = encodeAnswers(t.a, data.number, i);
      changed = true;
    });
    if (changed) {
      await db.query(`update lg.boards set data = $2::text::jsonb, public_data = $3::text::jsonb where puzzle_date = $1`, [date, JSON.stringify(data), JSON.stringify(pub)]);
    }
  }
  clearBoardMemo();
}

export async function dismissMiss(db: Db, promptId: string, norm: string) {
  await db.query(`insert into lg.miss_reviews (prompt_id, norm, verdict) values ($1, $2, 'rejected') on conflict do nothing`, [promptId, norm]);
}
