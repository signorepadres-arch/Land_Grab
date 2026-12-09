"use client";

import { useEffect, useState } from "react";

/** Counts down to `target`, using the server clock (`offset` = server − device, in ms). */
export function Countdown({ target, offset }: { target: string; offset: number }) {
  const [now, setNow] = useState(() => Date.now() + offset);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now() + offset), 1000);
    return () => clearInterval(t);
  }, [offset]);
  const ms = new Date(target).getTime() - now;
  if (ms <= 0) return <span>now. Refresh for the new map!</span>;
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return (
    <span className="tabular-nums" suppressHydrationWarning>
      {h}h {String(m).padStart(2, "0")}m {String(sec).padStart(2, "0")}s
    </span>
  );
}
