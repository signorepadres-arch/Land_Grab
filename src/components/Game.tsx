"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Castle, Hourglass, Star, Volume2, VolumeX } from "lucide-react";
import type { PublicBoard } from "@/lib/board";
import { CATEGORIES, type Category } from "@/lib/content/types";
import {
  applyMove,
  availableTiles,
  initialState,
  replay,
  RULES,
  summarize,
  timeLeft,
  type Claim,
  type GameState,
  type Move,
  type Outcome,
  type TileAnswers,
  type TileType,
} from "@/lib/engine";
import { decode, tileSeed } from "@/lib/obfuscate";
import { nextPuzzleAt } from "@/lib/time";
import { AnimatedNumber } from "./AnimatedNumber";
import { Celebration } from "./Celebration";
import { CATEGORY_ICONS, FLIP_TIMING, HexMap, type Fx } from "./HexMap";
import { Results, type ResultView } from "./Results";
import { buzz, sfx } from "./sound";

type Phase = "loading" | "error" | "ready" | "playing" | "submitting" | "done";

interface Attempt {
  startedAt: string;
  finished: boolean;
  result: (ResultView & { claims: Claim[] }) | null;
}

interface Banner {
  id: number;
  title: string;
  sub: string;
  tone: "gold" | "land";
}

interface Chip {
  id: number;
  text: string;
  good: boolean;
}

const movesKey = (date: string) => `lg:moves:${date}`;

async function api<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method: body === undefined ? "GET" : "POST",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error ?? "Network error"), { code: data.code, status: res.status });
  return data as T;
}

function formatClock(ms: number) {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

const TYPE_INFO: Record<TileType, { label: string; points: string }> = {
  hq: { label: "Headquarters", points: "" },
  standard: { label: "Territory", points: "+100" },
  landmark: { label: "Landmark", points: "+250" },
  fortress: { label: "Fortress", points: "+400" },
  supply: { label: "Supply depot", points: "+100 · +5s" },
  caravan: { label: "Supply caravan", points: "+150 · +10s" },
};

export function Game() {
  const [phase, setPhase] = useState<Phase>("loading");
  const [error, setError] = useState<string | null>(null);
  const [board, setBoard] = useState<PublicBoard | null>(null);
  const [nickname, setNickname] = useState<string | null>(null);
  const [state, setState] = useState<GameState>(initialState);
  const [selected, setSelected] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [effects, setEffects] = useState<Fx[]>([]);
  const [banner, setBanner] = useState<Banner | null>(null);
  const [chips, setChips] = useState<Chip[]>([]);
  const [feedback, setFeedback] = useState<{ id: number; text: string; tone: "good" | "bad" | "info" } | null>(null);
  const [result, setResult] = useState<(ResultView & { claims: Claim[] }) | null>(null);
  const [practice, setPractice] = useState(false);
  const [now, setNow] = useState(0);
  const [sound, setSound] = useState(true);
  const [shaking, setShaking] = useState(false);
  const [celebrate, setCelebrate] = useState(false);

  const answersRef = useRef<TileAnswers[]>([]);
  const movesRef = useRef<Move[]>([]);
  const t0Ref = useRef(0);
  const [clock, setClock] = useState({ offset: 0, nextAt: "" });
  const finishRef = useRef<(s: GameState) => void>(() => {});
  const fxId = useRef(1);
  const inputRef = useRef<HTMLInputElement>(null);
  const stateRef = useRef(state);
  const lastTick = useRef(-1);
  const finishing = useRef(false);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const tiles = useMemo(() => board?.tiles ?? [], [board]);
  const types = useMemo(() => tiles.map((t) => t.type), [tiles]);
  const ans = useCallback((i: number) => answersRef.current[i], []);
  const available = useMemo(() => new Set(phase === "playing" ? availableTiles(state) : []), [state, phase]);
  const elapsed = phase === "playing" ? now : 0;
  const left = phase === "playing" ? timeLeft(state, elapsed) : phase === "ready" || phase === "loading" ? RULES.baseMs : 0;

  const nextId = () => fxId.current++;
  const addFx = useCallback((fx: Fx, ms: number) => {
    setEffects((e) => [...e, fx]);
    setTimeout(() => setEffects((e) => e.filter((x) => x.id !== fx.id)), ms);
  }, []);
  const addChip = useCallback((text: string, good: boolean) => {
    const c = { id: fxId.current++, text, good };
    setChips((x) => [...x, c]);
    setTimeout(() => setChips((x) => x.filter((y) => y.id !== c.id)), 1300);
  }, []);
  const showBanner = useCallback((b: Omit<Banner, "id">) => {
    const id = fxId.current++;
    setBanner({ ...b, id });
    setTimeout(() => setBanner((cur) => (cur?.id === id ? null : cur)), 2300);
  }, []);

  // ——— Loading ———
  const load = useCallback(async (retry = false) => {
    if (retry) {
      setPhase("loading");
      setError(null);
    }
    try {
      const data = await api<{ board: PublicBoard; attempt: Attempt | null; nickname: string | null; serverNow: string }>("/api/game");
      setSound(sfx().enabled);
      setClock({ offset: new Date(data.serverNow).getTime() - Date.now(), nextAt: nextPuzzleAt(new Date(data.serverNow)).toISOString() });
      answersRef.current = data.board.tiles.map((t) => {
        if (!t.k) return { index: [], decoys: [] };
        const { i, d } = decode<{ i: string[][]; d: string[] }>(t.k, tileSeed(data.board.number, t.id));
        return { index: i, decoys: d };
      });
      setBoard(data.board);
      setNickname(data.nickname);
      const a = data.attempt;
      if (a?.finished && a.result) {
        const s = initialState();
        s.claims = a.result.claims;
        setState(s);
        setResult(a.result);
        setPhase("done");
        return;
      }
      if (a) {
        // Resume an attempt in progress: the clock kept running while you were away.
        let saved: Move[] = [];
        try {
          saved = JSON.parse(localStorage.getItem(movesKey(data.board.date)) ?? "[]");
        } catch {}
        const serverElapsed = new Date(data.serverNow).getTime() - new Date(a.startedAt).getTime();
        let r;
        try {
          r = replay(data.board.tiles, (i) => answersRef.current[i], saved);
        } catch {
          saved = [];
          r = replay(data.board.tiles, (i) => answersRef.current[i], []);
        }
        movesRef.current = saved;
        t0Ref.current = performance.now() - serverElapsed;
        setState(r.state);
        setNow(serverElapsed);
        setPhase("playing");
        return;
      }
      setPhase("ready");
    } catch (e) {
      setError((e as Error).message);
      setPhase("error");
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load]);

  // ——— Clock ———
  useEffect(() => {
    if (phase !== "playing") return;
    let raf = 0;
    const loop = () => {
      const t = performance.now() - t0Ref.current;
      setNow(t);
      const s = stateRef.current;
      const remaining = timeLeft(s, t);
      const sec = Math.ceil(remaining / 1000);
      if (sec <= 5 && sec > 0 && sec !== lastTick.current) {
        lastTick.current = sec;
        sfx().tick();
      }
      if (remaining <= 0 || s.ended) {
        finishRef.current(s.ended ? s : { ...s, ended: true, endT: t });
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  // ——— Finishing ———
  const finish = useCallback(
    async (final: GameState) => {
      if (!board || finishing.current) return;
      finishing.current = true;
      setSelected(null);
      if (final.complete) {
        sfx().complete();
        setCelebrate(true);
        setTimeout(() => setCelebrate(false), 4500);
        await new Promise((r) => setTimeout(r, 1800)); // let the conquest play out
      } else sfx().end();
      setPhase("submitting");
      const local = summarize(board.tiles, final);
      if (practice) {
        setTimeout(() => {
          setResult({ ...local, claims: final.claims });
          setPhase("done");
          finishing.current = false;
        }, 900);
        return;
      }
      for (let attempt = 0; attempt < 4; attempt++) {
        try {
          const data = await api<{ attempt: Attempt }>("/api/game/finish", { date: board.date, moves: movesRef.current });
          setResult(data.attempt.result);
          setState((s) => ({ ...s, claims: data.attempt.result!.claims }));
          setPhase("done");
          finishing.current = false;
          try {
            localStorage.removeItem(movesKey(board.date));
          } catch {}
          return;
        } catch (e) {
          const code = (e as { code?: string }).code;
          if (code === "running") await new Promise((r) => setTimeout(r, 1500));
          else if (attempt === 3) {
            setError((e as Error).message);
            setPhase("error");
            finishing.current = false;
            return;
          } else await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
        }
      }
      setError("We couldn't record your result. Your moves are saved on this device; try again.");
      setPhase("error");
      finishing.current = false;
    },
    [board, practice],
  );

  useEffect(() => {
    finishRef.current = (s) => void finish(s);
  }, [finish]);

  // ——— Starting ———
  async function start() {
    if (!board) return;
    sfx().unlock();
    if (practice) {
      t0Ref.current = performance.now();
      setNow(0);
      setPhase("playing");
      setTimeout(() => inputRef.current?.focus(), 30);
      return;
    }
    try {
      setPhase("submitting");
      const data = await api<{ attempt: Attempt; serverNow: string }>("/api/game/start", { date: board.date });
      const serverElapsed = new Date(data.serverNow).getTime() - new Date(data.attempt.startedAt).getTime();
      t0Ref.current = performance.now() - Math.max(0, serverElapsed);
      movesRef.current = [];
      setNow(0);
      setPhase("playing");
      setTimeout(() => inputRef.current?.focus(), 30);
    } catch (e) {
      setError((e as Error).message);
      setPhase("error");
    }
  }

  function startPractice() {
    movesRef.current = [];
    lastTick.current = -1;
    setPractice(true);
    setResult(null);
    setState(initialState());
    setEffects([]);
    setFeedback(null);
    setPhase("ready");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // ——— Playing ———
  const select = useCallback((id: number) => {
    setSelected(id);
    setFeedback(null);
    sfx().soft();
    inputRef.current?.focus();
  }, []);

  function react(outcome: Outcome, typed: string) {
    const id = nextId();
    switch (outcome.kind) {
      case "captured": {
        const type = tiles[outcome.tile].type;
        addFx({ id, kind: "capture", tile: outcome.tile, type, points: outcome.points, bonusMs: outcome.bonusMs }, 1500);
        if (type === "landmark") sfx().landmark();
        else if (type === "supply" || type === "caravan") sfx().supply();
        else if (type === "fortress") sfx().landmark();
        else sfx().capture();
        if (outcome.bonusMs) addChip(`+${outcome.bonusMs / 1000}s`, true);
        const msg = type === "landmark" ? "Landmark taken" : type === "fortress" ? "The fortress falls" : type === "supply" ? "Supplies secured, +5s" : type === "caravan" ? "Caravan captured, +10s" : "Conquered";
        setFeedback({ id, text: `${msg}! +${outcome.points}`, tone: "good" });
        const count = outcome.groups.flat().length;
        if (count) {
          const dur = FLIP_TIMING.LASSO_MS + count * FLIP_TIMING.FLIP_STEP_MS + 1500;
          addFx({ id: nextId(), kind: "encircle", groups: outcome.groups, origin: outcome.tile, points: outcome.encirclePoints, count }, dur);
          setTimeout(() => sfx().encircle(count), 0);
          setTimeout(() => setShaking(true), FLIP_TIMING.LASSO_MS);
          setTimeout(() => setShaking(false), FLIP_TIMING.LASSO_MS + 480);
          buzz([20, 40, 20]);
          showBanner({
            title: count === 1 ? "Encircled!" : `Encirclement ×${count}`,
            sub: `+${outcome.encirclePoints} without a single answer`,
            tone: "gold",
          });
          setFeedback({ id, text: `${msg} (+${outcome.points}), and ${count} ${count === 1 ? "territory" : "territories"} surrendered!`, tone: "good" });
        }
        if (outcome.complete) {
          addFx({ id: nextId(), kind: "complete", bonus: outcome.completeBonus }, 3000);
          showBanner({ title: "Total conquest!", sub: `+${outcome.completeBonus} bonus`, tone: "land" });
        }
        setSelected(null);
        break;
      }
      case "progress":
        addFx({ id, kind: "progress", tile: outcome.tile, found: outcome.found, need: outcome.need }, 1400);
        sfx().fortressHit(outcome.found);
        buzz(15);
        setFeedback({
          id,
          text:
            tiles[outcome.tile].type === "caravan"
              ? `Wagon ${outcome.found} of ${outcome.need} loaded. One more different answer for +10s.`
              : `Breach ${outcome.found} of ${outcome.need}. Give a different answer to break through.`,
          tone: "info",
        });
        break;
      case "wrong":
        addFx({ id, kind: "wrong", tile: outcome.tile }, 700);
        addChip(`−${outcome.penaltyMs / 1000}s`, false);
        sfx().wrong();
        buzz(60);
        setFeedback({ id, text: `“${typed}” isn't on our map. −${outcome.penaltyMs / 1000}s`, tone: "bad" });
        break;
      case "repeat":
        setFeedback({ id, text: outcome.reason === "used" ? "You've already used that one here. Try another." : "Already tried that. No penalty.", tone: "info" });
        break;
      default:
        break;
    }
  }

  function submit(e?: React.FormEvent) {
    e?.preventDefault();
    if (phase !== "playing") return;
    const typed = text.trim();
    if (!typed) return;
    if (selected === null) {
      setFeedback({ id: nextId(), text: "Pick a glowing territory first.", tone: "info" });
      return;
    }
    const move: Move = { tile: selected, text: typed, t: Math.round(performance.now() - t0Ref.current) };
    const r = applyMove(tiles, ans, state, move);
    if (r.outcome.kind === "ignored") {
      if (r.outcome.reason === "time") setState(r.state);
      return;
    }
    movesRef.current = [...movesRef.current, move];
    if (!practice && board) {
      try {
        localStorage.setItem(movesKey(board.date), JSON.stringify(movesRef.current));
      } catch {}
    }
    setState(r.state);
    setText("");
    react(r.outcome, typed);
    if (r.state.ended) void finish(r.state);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Tab" && phase === "playing") {
      e.preventDefault();
      const list = [...available].sort((a, b) => a - b);
      if (!list.length) return;
      const i = selected === null ? -1 : list.indexOf(selected);
      const next = list[(i + (e.shiftKey ? -1 : 1) + list.length) % list.length];
      select(next);
    } else if (e.key === "Escape") {
      setSelected(null);
    }
  }

  // ——— Render ———
  if (phase === "loading" && !board) {
    return (
      <div className="pt-24 text-center text-ink-soft">
        <div className="font-display text-[28px] font-bold text-ink animate-pulse">LANDGRAB.</div>
        <p className="mt-2 text-[14px]">Unrolling today&apos;s map…</p>
      </div>
    );
  }

  if (phase === "error") {
    return (
      <div className="pt-20 text-center">
        <p className="font-display text-[22px] font-semibold">The map won&apos;t unroll.</p>
        <p className="mt-2 text-ink-soft text-[14px]">{error}</p>
        <button onClick={() => void load(true)} className="mt-5 rounded-full bg-ink text-paper h-11 px-6 font-semibold">
          Try again
        </button>
      </div>
    );
  }

  if (!board) return null;
  const sel = selected !== null ? tiles[selected] : null;
  const sum = summarize(tiles, state);
  const urgent = phase === "playing" && left <= 10_000;
  const SelIcon = sel?.cat ? CATEGORY_ICONS[sel.cat as Category] : null;

  return (
    <div className="pt-1">
      {celebrate && <Celebration />}
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-[30px] leading-none tracking-tight">LANDGRAB.</h1>
          <p className="text-[11px] uppercase tracking-[0.22em] text-ink-soft font-semibold mt-1">
            {practice ? "Practice" : "Daily"} #{String(board.number).padStart(3, "0")}
          </p>
        </div>
        <button
          onClick={() => {
            const on = !sound;
            sfx().setEnabled(on);
            setSound(on);
          }}
          className="p-2 -mr-2 rounded-md text-ink-soft hover:text-ink hover:bg-paper"
          aria-label={sound ? "Mute sounds" : "Turn sounds on"}
        >
          {sound ? <Volume2 size={19} /> : <VolumeX size={19} />}
        </button>
      </div>

      {/* Status bar */}
      <div className="mt-3 grid grid-cols-3 rounded-[var(--radius-card)] border border-line bg-paper/80 divide-x divide-line">
        <div className="relative px-3 py-2">
          <div className="text-[10px] uppercase tracking-[0.16em] text-ink-soft font-semibold">Time left</div>
          <div className={`font-display text-[28px] font-bold leading-tight tabular-nums ${urgent ? "text-oxblood lg-urgent" : ""}`}>{formatClock(left)}</div>
          {chips.map((c) => (
            <span key={c.id} className={`lg-chip absolute right-2 top-3 text-[13px] font-bold ${c.good ? "text-land" : "text-oxblood"}`}>
              {c.text}
            </span>
          ))}
        </div>
        <div className="px-3 py-2">
          <div className="text-[10px] uppercase tracking-[0.16em] text-ink-soft font-semibold">Score</div>
          <div className="font-display text-[28px] font-bold leading-tight">
            <AnimatedNumber value={result && phase === "done" ? result.score : state.score} />
          </div>
        </div>
        <div className="px-3 py-2">
          <div className="text-[10px] uppercase tracking-[0.16em] text-ink-soft font-semibold">Territory</div>
          <div className="font-display text-[28px] font-bold leading-tight tabular-nums">
            <AnimatedNumber value={result && phase === "done" ? result.territory : sum.territory} />
            <span className="text-[17px] text-ink-soft">/36</span>
          </div>
        </div>
      </div>

      {/* Map */}
      <div className="relative mt-3 rounded-[var(--radius-card)] border border-line bg-[#f6eedb] shadow-[inset_0_0_40px_rgba(140,110,60,0.12)] overflow-hidden">
        <div className={shaking ? "lg-shake-soft" : ""}>
          <div className="mx-auto w-full" style={{ maxWidth: "min(100%, calc(56dvh * 1.12))" }}>
            <HexMap
              tiles={tiles}
              claims={state.claims}
              found={state.found}
              available={available}
              selected={selected}
              effects={effects}
              interactive={phase === "playing"}
              onSelect={select}
            />
          </div>
        </div>
        <Compass />
        {banner && (
          <div
            key={banner.id}
            className={`lg-banner pointer-events-none absolute left-1/2 top-4 z-10 rounded-full px-5 py-2 text-center shadow-lg border ${
              banner.tone === "gold" ? "bg-[#fbf0cf] border-gold text-ink" : "bg-land border-land-deep text-paper"
            }`}
          >
            <div className="font-display text-[19px] font-bold uppercase tracking-wide leading-tight whitespace-nowrap">{banner.title}</div>
            <div className="text-[12px] font-semibold opacity-80 whitespace-nowrap">{banner.sub}</div>
          </div>
        )}
        {phase === "submitting" && (
          <div className="absolute inset-0 grid place-items-center bg-paper/40 backdrop-blur-[1px]">
            <div className="rounded-full bg-ink text-paper px-5 py-2 text-[14px] font-semibold">{state.ended || left <= 0 ? "Counting your territory…" : "Preparing the map…"}</div>
          </div>
        )}
      </div>

      {/* Prompt / controls */}
      {phase === "ready" && <Intro onStart={start} practice={practice} />}

      {phase === "playing" && (
        <form onSubmit={submit} className="mt-3 rounded-[var(--radius-card)] border border-line bg-paper px-4 py-3.5 shadow-[0_10px_30px_-20px_rgba(43,38,32,0.5)]">
          {sel ? (
            <div key={sel.id} className="lg-fade-in">
              <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.16em] font-bold text-ink-soft">
                {SelIcon && <SelIcon size={14} />}
                {CATEGORIES[sel.cat as Category]?.label}
                <span className="text-line">•</span>
                <span className={sel.type === "landmark" ? "text-gold" : sel.type === "fortress" ? "text-oxblood" : sel.type === "supply" || sel.type === "caravan" ? "text-land" : ""}>
                  {TYPE_INFO[sel.type].label} {TYPE_INFO[sel.type].points}
                </span>
                {sel.need > 1 && (
                  <span className={`ml-auto normal-case tracking-normal font-semibold ${sel.type === "caravan" ? "text-land" : "text-oxblood"}`}>
                    {state.found[sel.id]?.length ?? 0}/{sel.need} answers
                  </span>
                )}
              </div>
              <p className="font-display text-[21px] leading-snug font-semibold mt-1.5">{sel.q}</p>
            </div>
          ) : (
            <p className="text-[15px] text-ink-soft py-1.5">
              Tap a <span className="font-semibold text-gold">glowing</span> territory bordering your land.
              <span className="hidden sm:inline"> Press Tab to cycle.</span>
            </p>
          )}
          <div className="mt-2.5 flex gap-2">
            <input
              ref={inputRef}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder={sel ? "Your answer" : "Choose a territory…"}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              enterKeyHint="go"
              maxLength={60}
              className={`min-w-0 flex-1 h-12 rounded-lg border bg-white/80 px-3.5 text-[17px] outline-none focus:border-ink ${
                feedback?.tone === "bad" ? "border-oxblood lg-shake" : "border-line"
              }`}
              key={feedback?.tone === "bad" ? feedback.id : "input"}
              autoFocus
            />
            <button type="submit" className="h-12 px-5 rounded-lg bg-land text-paper font-semibold text-[15px] hover:bg-land-deep active:scale-[0.97] transition disabled:opacity-40" disabled={!sel || !text.trim()}>
              Conquer
            </button>
          </div>
          <p
            key={feedback?.id}
            className={`min-h-[20px] mt-2 text-[13.5px] font-medium ${feedback ? "lg-fade-in" : ""} ${
              feedback?.tone === "good" ? "text-land-deep" : feedback?.tone === "bad" ? "text-oxblood" : "text-ink-soft"
            }`}
            aria-live="polite"
          >
            {feedback?.text}
          </p>
        </form>
      )}

      {phase === "done" && result && (
        <Results
          result={result}
          claims={result.claims}
          types={types}
          number={board.number}
          practice={practice}
          nickname={nickname}
          nextAt={clock.nextAt}
          offset={clock.offset}
          onNickname={async (name) => {
            try {
              const r = await api<{ nickname: string }>("/api/game/name", { nickname: name });
              setNickname(r.nickname);
              return "Saved. You'll appear under that name.";
            } catch (e) {
              return (e as Error).message;
            }
          }}
          onPractice={startPractice}
        />
      )}
    </div>
  );
}

function Intro({ onStart, practice }: { onStart: () => void; practice: boolean }) {
  return (
    <section className="lg-fade-in mt-3 rounded-[var(--radius-card)] border border-line bg-paper px-5 py-5 shadow-[0_10px_30px_-20px_rgba(43,38,32,0.5)]">
      <p className="font-display italic text-[18px] text-ink-soft">Knowledge is territory.</p>
      <ul className="mt-3 grid gap-2 text-[14.5px] leading-snug">
        <li>
          <strong>90 seconds.</strong> Conquer any territory that borders your land by naming one valid answer.
        </li>
        <li>
          <strong>Surround</strong> unclaimed land and it surrenders for free (+150 each). The outer edge can&apos;t be surrounded.
        </li>
        <li>
          <strong>Wrong answers cost 3 seconds.</strong> Switch territories any time, free.
        </li>
      </ul>
      <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[12.5px]">
        <Legend icon={<Star size={14} className="text-gold" fill="currentColor" />} title="Landmark" note="Harder · 250" />
        <Legend icon={<Castle size={14} className="text-stone" />} title="Fortress" note="3 answers · 400" />
        <Legend icon={<Hourglass size={14} className="text-[#8a6413]" />} title="Supply" note="+5 seconds" />
        <Legend icon={<Hourglass size={14} className="text-land" />} title="Caravan" note="2 answers · +10s" />
      </div>
      <p className="mt-3 text-[12.5px] text-ink-soft">Study the categories first: the clock only starts when you do. {practice ? "Practice runs aren't ranked." : "One official attempt per day."}</p>
      <button onClick={onStart} className="mt-4 w-full h-13 py-3.5 rounded-full bg-ink text-paper font-semibold text-[16px] hover:bg-ink/90 active:scale-[0.99] transition">
        {practice ? "Start practice run" : "Start the clock"}
      </button>
    </section>
  );
}

function Legend({ icon, title, note }: { icon: React.ReactNode; title: string; note: string }) {
  return (
    <div className="rounded-lg border border-line bg-parchment/60 px-2.5 py-2">
      <div className="flex items-center gap-1.5 font-semibold">
        {icon}
        {title}
      </div>
      <div className="text-ink-soft mt-0.5">{note}</div>
    </div>
  );
}

function Compass() {
  return (
    <svg className="pointer-events-none absolute right-2.5 bottom-2.5 opacity-40" width="34" height="34" viewBox="-20 -20 40 40" aria-hidden="true">
      <circle r="17" fill="none" stroke="#6b6152" strokeWidth="1" />
      <polygon points="0,-16 3.5,0 0,16 -3.5,0" fill="#2b2620" />
      <polygon points="-16,0 0,-3 16,0 0,3" fill="#6b6152" />
      <text y="-19" textAnchor="middle" fontSize="7" fontWeight="700" fill="#2b2620">
        N
      </text>
    </svg>
  );
}

