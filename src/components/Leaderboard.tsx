"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Crown } from "lucide-react";
import type { Claim, TileType } from "@/lib/engine";
import { MiniMap } from "./HexMap";

interface Entry {
  rank: number;
  name: string;
  score: number;
  territory: number;
  encircled: number;
  complete: boolean;
  claims: Claim[];
  you: boolean;
}

interface Data {
  number: number;
  date: string;
  types: TileType[];
  total: number;
  entries: Entry[];
  you: { rank: number | null; score: number; territory: number; name: string } | null;
}

export function Leaderboard() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    fetch("/api/leaderboard", { cache: "no-store" })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error ?? "Couldn't load the leaderboard.");
        setData(d);
      })
      .catch((e) => setError(e.message));
  }, []);

  return (
    <div className="pt-2">
      <h1 className="font-display font-bold text-[30px] leading-none tracking-tight">Today&apos;s conquerors</h1>
      {data && (
        <p className="text-[13px] text-ink-soft mt-1.5">
          Map #{String(data.number).padStart(3, "0")} · {data.total.toLocaleString("en-US")} ranked {data.total === 1 ? "player" : "players"}
        </p>
      )}
      {error && <p className="mt-6 text-oxblood">{error}</p>}
      {!data && !error && <p className="mt-6 text-ink-soft">Loading…</p>}
      {data && data.entries.length === 0 && (
        <p className="mt-6 text-ink-soft">
          No one has finished today&apos;s map yet. <Link href="/" className="underline font-semibold text-ink">Be the first.</Link>
        </p>
      )}
      {data && data.entries.length > 0 && (
        <ol className="mt-4 grid gap-2">
          {data.entries.map((e, i) => (
            <li
              key={i}
              className={`flex items-center gap-3 rounded-[var(--radius-card)] border px-3 py-2.5 ${e.you ? "border-land bg-[#e8efe1]" : "border-line bg-paper"}`}
            >
              <span className="w-7 text-center font-display font-bold text-[18px] tabular-nums">
                {e.rank === 1 ? <Crown size={18} className="inline text-gold" fill="currentColor" /> : e.rank}
              </span>
              <MiniMap claims={e.claims} types={data.types} size={58} />
              <div className="min-w-0 flex-1">
                <div className="font-semibold truncate">
                  {e.name}
                  {e.you && <span className="ml-1.5 text-[11px] uppercase tracking-wider text-land font-bold">You</span>}
                </div>
                <div className="text-[12.5px] text-ink-soft">
                  {e.complete ? "Total conquest" : `${e.territory}/36 conquered`}
                  {e.encircled ? ` · ${e.encircled} encircled` : ""}
                </div>
              </div>
              <div className="font-display font-bold text-[20px] tabular-nums">{e.score.toLocaleString("en-US")}</div>
            </li>
          ))}
        </ol>
      )}
      {data?.you && (
        <p className="mt-4 text-[14px] text-ink-soft">
          You: <strong className="text-ink">#{data.you.rank}</strong> with {data.you.score.toLocaleString("en-US")} pts ({data.you.territory}/36)
        </p>
      )}
      <p className="mt-6 text-[12.5px] text-ink-soft">Each map shows how that player carved up today&apos;s board. Scores are verified on the server by replaying every answer.</p>
    </div>
  );
}
