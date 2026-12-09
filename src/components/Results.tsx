"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, Copy, RotateCcw, Share2, Trophy } from "lucide-react";
import type { Claim, Summary, TileType } from "@/lib/engine";
import { emojiMap, shareText } from "@/lib/share";
import { AnimatedNumber } from "./AnimatedNumber";
import { Countdown } from "./Countdown";

export interface ResultView extends Summary {
  ranked?: boolean;
  rank?: number | null;
  total?: number;
  percentile?: number | null;
}

function headline(r: ResultView): string {
  if (r.complete) return "Total conquest.";
  if (r.territory >= 30) return "An empire to be feared.";
  if (r.territory >= 24) return "A formidable realm.";
  if (r.territory >= 16) return "A respectable kingdom.";
  if (r.territory >= 9) return "A growing province.";
  if (r.territory >= 1) return "A modest outpost.";
  return "The map remains unclaimed.";
}

export function Results({
  result,
  claims,
  types,
  number,
  practice,
  nickname,
  nextAt,
  offset,
  onNickname,
  onPractice,
}: {
  result: ResultView;
  claims: Claim[];
  types: TileType[];
  number: number;
  practice: boolean;
  nickname: string | null;
  nextAt: string;
  offset: number;
  onNickname: (name: string) => Promise<string | null>;
  onPractice: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [name, setName] = useState(nickname ?? "");
  const [nameMsg, setNameMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const url = process.env.NEXT_PUBLIC_SITE_URL || (typeof window !== "undefined" ? window.location.origin : "");
  const text = shareText({ number, score: result.score, territory: result.territory, encircled: result.encircled, complete: result.complete, claims, types, url, practice });

  async function share() {
    try {
      if (navigator.share && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)) {
        await navigator.share({ text });
        return;
      }
    } catch {
      /* fall through to copy */
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  async function saveName(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNameMsg(await onNickname(name));
    setSaving(false);
  }

  return (
    <section className="lg-fade-in mt-4 rounded-[var(--radius-card)] border border-line bg-paper shadow-[0_10px_30px_-18px_rgba(43,38,32,0.45)] overflow-hidden">
      <div className="px-5 pt-5 pb-4 text-center border-b border-line">
        <p className="text-[11px] uppercase tracking-[0.2em] text-ink-soft font-semibold">
          Landgrab #{number}
          {practice ? " · practice" : ""}
        </p>
        <h2 className="font-display text-[26px] font-semibold leading-tight mt-1">{headline(result)}</h2>
        <div className="mt-3 font-display text-[52px] font-bold leading-none">
          <AnimatedNumber value={result.score} />
          <span className="text-[18px] font-semibold text-ink-soft ml-1.5">pts</span>
        </div>
        {!practice && result.ranked && result.rank != null && (
          <p className="mt-2 text-[14px] text-ink-soft">
            Rank <strong className="text-ink">#{result.rank}</strong> of {result.total?.toLocaleString("en-US")} today
            {result.percentile != null && result.total! > 1 && <> · top {result.percentile}%</>}
          </p>
        )}
        {!practice && result.ranked === false && <p className="mt-2 text-[13px] text-ink-soft">This finish arrived late, so it isn&apos;t ranked.</p>}
      </div>

      <dl className="grid grid-cols-4 divide-x divide-line border-b border-line text-center">
        {[
          ["Territory", `${result.territory}/36`],
          ["Landmarks", `${result.landmarks}/${result.landmarksTotal}`],
          ["Encircled", String(result.encircled)],
          ["Accuracy", `${result.accuracy}%`],
        ].map(([k, v]) => (
          <div key={k} className="py-3">
            <dt className="text-[10px] uppercase tracking-[0.14em] text-ink-soft font-semibold">{k}</dt>
            <dd className="font-display text-[20px] font-semibold mt-0.5 tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>

      <div className="px-5 py-4 grid gap-4">
        <pre className="text-center text-[17px] leading-[1.15] font-sans select-all" aria-label="Your map as emoji">
          {emojiMap(claims, types)}
        </pre>
        <div className="flex gap-2">
          <button onClick={share} className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-ink text-paper h-12 font-semibold text-[15px] hover:bg-ink/90 active:scale-[0.98] transition">
            {copied ? <Check size={18} /> : /Mobi|Android|iPhone|iPad/i.test(typeof navigator !== "undefined" ? navigator.userAgent : "") ? <Share2 size={18} /> : <Copy size={18} />}
            {copied ? "Copied!" : "Share your map"}
          </button>
          <Link href="/leaderboard" className="inline-flex items-center justify-center gap-2 rounded-full border border-ink/70 h-12 px-5 font-semibold text-[15px] hover:bg-parchment">
            <Trophy size={17} /> Rankings
          </Link>
        </div>

        {!practice && result.ranked && (
          <form onSubmit={saveName} className="flex items-center gap-2">
            <label htmlFor="lg-name" className="text-[13px] text-ink-soft shrink-0">
              Leaderboard name
            </label>
            <input
              id="lg-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={18}
              placeholder="Cartographer"
              className="min-w-0 flex-1 h-10 rounded-lg border border-line bg-white/70 px-3 text-[15px] outline-none focus:border-ink"
            />
            <button disabled={saving || name.trim() === (nickname ?? "")} className="h-10 px-4 rounded-lg bg-land text-paper text-[14px] font-semibold disabled:opacity-40">
              Save
            </button>
          </form>
        )}
        {nameMsg && <p className="text-[13px] text-ink-soft -mt-2">{nameMsg}</p>}

        <button onClick={onPractice} className="inline-flex items-center justify-center gap-2 text-[14px] font-semibold text-ink-soft hover:text-ink">
          <RotateCcw size={15} /> Practice this map again (unranked)
        </button>
        <p className="text-center text-[13px] text-ink-soft">
          Next map in <Countdown target={nextAt} offset={offset} />
        </p>
      </div>
    </section>
  );
}
