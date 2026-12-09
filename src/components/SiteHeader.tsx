"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CircleHelp, Map as MapIcon, Trophy } from "lucide-react";

export function SiteHeader() {
  const pathname = usePathname();
  return (
    <header className="flex items-center justify-between h-12">
      <Link href="/" className="flex items-center gap-2 -ml-1 p-1 rounded-md hover:bg-paper" aria-label="Landgrab home">
        <HexMark />
        {pathname !== "/" && <span className="font-display font-bold text-[16px] tracking-tight">LANDGRAB.</span>}
      </Link>
      <nav className="flex items-center gap-0.5 -mr-2">
        <Link href="/" className={`p-2 rounded-md hover:bg-paper ${pathname === "/" ? "text-ink" : "text-ink-soft"}`} aria-label="Today's map">
          <MapIcon size={19} />
        </Link>
        <Link href="/leaderboard" className={`p-2 rounded-md hover:bg-paper ${pathname === "/leaderboard" ? "text-ink" : "text-ink-soft"}`} aria-label="Leaderboard">
          <Trophy size={19} />
        </Link>
        <Link href="/how-to-play" className={`p-2 rounded-md hover:bg-paper ${pathname === "/how-to-play" ? "text-ink" : "text-ink-soft"}`} aria-label="How to play">
          <CircleHelp size={19} />
        </Link>
      </nav>
    </header>
  );
}

export function HexMark({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <polygon points="16,2 28,9 28,23 16,30 4,23 4,9" fill="#4e7c5b" stroke="#2b2620" strokeWidth="2" strokeLinejoin="round" />
      <path d="M13 23V9.5l8 3.2-8 3.2" fill="#f7f0dd" stroke="#f7f0dd" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}
