"use client";

import { useEffect, useRef, useState } from "react";

export function AnimatedNumber({ value, className = "" }: { value: number; className?: string }) {
  const [shown, setShown] = useState(value);
  const [pop, setPop] = useState(false);
  const from = useRef(value);
  useEffect(() => {
    if (value === from.current) return;
    const start = from.current;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    from.current = value;
    if (reduce) {
      const raf = requestAnimationFrame(() => setShown(value));
      return () => cancelAnimationFrame(raf);
    }
    const t0 = performance.now();
    let raf = 0;
    let first = true;
    const tick = (t: number) => {
      if (first) {
        first = false;
        setPop(true);
      }
      const k = Math.min(1, (t - t0) / 550);
      setShown(Math.round(start + (value - start) * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(tick);
      else setPop(false);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <span className={`tabular-nums inline-block ${pop ? "lg-pop" : ""} ${className}`}>{shown.toLocaleString("en-US")}</span>;
}
