"use client";

import { memo, useMemo } from "react";
import {
  BookOpen,
  Briefcase,
  Car,
  Castle,
  Clapperboard,
  Cpu,
  Flag,
  FlaskConical,
  Globe,
  Hourglass,
  Music,
  PawPrint,
  Rocket,
  Scroll,
  Star,
  Trophy,
  Tv,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";
import { CATEGORIES, type Category } from "@/lib/content/types";
import type { BoardTile, Claim, TileType } from "@/lib/engine";
import { HEXES, hexCenter, hexCorners } from "@/lib/hex";

export const CATEGORY_ICONS: Record<Category, LucideIcon> = {
  geography: Globe,
  movies: Clapperboard,
  sports: Trophy,
  food: UtensilsCrossed,
  music: Music,
  business: Briefcase,
  science: FlaskConical,
  history: Scroll,
  animals: PawPrint,
  technology: Cpu,
  cars: Car,
  television: Tv,
  literature: BookOpen,
  space: Rocket,
};

export type Fx =
  | { id: number; kind: "capture"; tile: number; type: TileType; points: number; bonusMs: number }
  | { id: number; kind: "encircle"; groups: number[][]; origin: number; points: number; count: number }
  | { id: number; kind: "wrong"; tile: number }
  | { id: number; kind: "progress"; tile: number; found: number; need: number }
  | { id: number; kind: "complete"; bonus: number };

const S = 44; // hex size (centre to corner)
const GAP = 2.2;
const LASSO_MS = 420;
const FLIP_STEP_MS = 110;

const C = {
  ink: "#2b2620",
  inkSoft: "#6b6152",
  cream: "#f7f0dd",
  land: "#4e7c5b",
  landDeep: "#36593f",
  landLight: "#b5cfae",
  gold: "#c4952f",
  goldLight: "#ecd391",
  stone: "#8a8272",
  oxblood: "#9a3b2c",
  wheat: "#e5c271",
};

const BASE_FILL: Record<TileType, { locked: string; open: string }> = {
  hq: { locked: C.oxblood, open: C.oxblood },
  standard: { locked: "#e6d7b8", open: "#fbf4e2" },
  landmark: { locked: "#e5cd8c", open: "#f6e2a6" },
  fortress: { locked: "#d3cab7", open: "#e9e2d2" },
  supply: { locked: "#e8d49d", open: "#f8e9bd" },
  caravan: { locked: "#e4cf98", open: "#f6e5b4" },
};

const centers = HEXES.map((h) => hexCenter(h.id, S));
const centerKey = (x: number, y: number) => `${Math.round(x)},${Math.round(y)}`;
const byCenter = new Map(centers.map((c, i) => [centerKey(c.x, c.y), i]));
const pts = (size: number) =>
  hexCorners(0, 0, size)
    .map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`)
    .join(" ");
const HEX = pts(S - GAP);
const HEX_INNER = pts(S - GAP - 5);

/** Outline (as an SVG path) of the outer boundary of a set of tiles. */
function outline(ids: Iterable<number>): string {
  const set = new Set(ids);
  let d = "";
  for (const id of set) {
    const { x, y } = centers[id];
    const corners = hexCorners(x, y, S);
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 180) * (60 * i);
      const n = byCenter.get(centerKey(x + Math.cos(a) * S * Math.sqrt(3), y + Math.sin(a) * S * Math.sqrt(3)));
      if (n !== undefined && set.has(n)) continue;
      const [x1, y1] = corners[i];
      const [x2, y2] = corners[(i + 1) % 6];
      d += `M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`;
    }
  }
  return d;
}

const W = S * Math.sqrt(3) * 7;
const H = S * 11;
const PAD = 14;
const VIEWBOX = `${-W / 2 - PAD} ${-H / 2 - PAD} ${W + PAD * 2} ${H + PAD * 2}`;

interface Props {
  tiles: BoardTile[];
  claims: Claim[];
  found: Record<number, number[]>;
  available: Set<number>;
  selected: number | null;
  effects: Fx[];
  interactive: boolean;
  onSelect: (id: number) => void;
}

function TypeMark({ type, color }: { type: TileType; color: string }) {
  const Icon = type === "landmark" ? Star : type === "fortress" ? Castle : type === "supply" || type === "caravan" ? Hourglass : null;
  if (!Icon) return null;
  return <Icon x={-6} y={-28} width={12} height={12} color={color} strokeWidth={2.4} fill={type === "landmark" ? color : "none"} />;
}

export const HexMap = memo(function HexMap({ tiles, claims, found, available, selected, effects, interactive, onSelect }: Props) {
  // Reveal timing for tiles captured by encirclement (they flip in sequence after the lasso is drawn).
  const reveal = useMemo(() => {
    const m = new Map<number, { delay: number; fx: number }>();
    for (const fx of effects) {
      if (fx.kind !== "encircle") continue;
      let k = 0;
      for (const g of fx.groups) for (const id of g) m.set(id, { delay: LASSO_MS + k++ * FLIP_STEP_MS, fx: fx.id });
    }
    return m;
  }, [effects]);
  const captured = useMemo(() => new Map(effects.filter((f) => f.kind === "capture").map((f) => [(f as { tile: number }).tile, f.id])), [effects]);
  const wrong = useMemo(() => new Map(effects.filter((f) => f.kind === "wrong").map((f) => [(f as { tile: number }).tile, f.id])), [effects]);
  const progress = useMemo(() => new Map(effects.filter((f) => f.kind === "progress").map((f) => [(f as { tile: number }).tile, f.id])), [effects]);
  const territory = useMemo(() => outline(HEXES.filter((h) => claims[h.id] !== 0).map((h) => h.id)), [claims]);

  return (
    <svg viewBox={VIEWBOX} className="w-full h-full select-none" role="group" aria-label="Map of territories">
      <defs>
        <pattern id="lg-hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="7" height="7" fill="transparent" />
          <line x1="0" y1="0" x2="0" y2="7" stroke={C.landLight} strokeWidth="2.2" opacity="0.55" />
        </pattern>
        <pattern id="lg-locked" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
          <line x1="0" y1="0" x2="0" y2="6" stroke={C.ink} strokeWidth="0.8" opacity="0.07" />
        </pattern>
        <filter id="lg-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <radialGradient id="lg-sheen" cx="35%" cy="25%" r="80%">
          <stop offset="0%" stopColor="#fff" stopOpacity="0.28" />
          <stop offset="60%" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>

      {tiles.map((t) => {
        const { x, y } = centers[t.id];
        const claim = claims[t.id];
        const owned = claim === 2 || claim === 3;
        const isAvail = available.has(t.id);
        const isSel = selected === t.id;
        const r = reveal.get(t.id);
        const capFx = captured.get(t.id);
        const wrongFx = wrong.get(t.id);
        const progFx = progress.get(t.id);
        const Icon = t.cat ? CATEGORY_ICONS[t.cat as Category] : null;
        const label = t.cat ? CATEGORIES[t.cat as Category].short : "";
        const fg = owned || claim === 1 ? C.cream : C.ink;
        const dim = !owned && !isAvail && claim === 0 ? 0.55 : 1;
        const base = BASE_FILL[t.type][isAvail ? "open" : "locked"];
        const f = found[t.id]?.length ?? 0;
        const typeLabel = t.type === "landmark" ? "Landmark · 250" : t.type === "fortress" ? "Fortress · 400 · needs 3 answers" : t.type === "supply" ? "Supply depot · 100 + 5s" : t.type === "caravan" ? "Supply caravan · 150 + 10s · needs 2 answers" : t.type === "hq" ? "Headquarters" : "Territory · 100";
        return (
          <g key={t.id} transform={`translate(${x.toFixed(2)} ${y.toFixed(2)})`}>
            <g
              key={wrongFx ?? progFx ?? "t"}
              className={`lg-tile ${wrongFx ? "lg-shake" : progFx ? "lg-crack" : ""}`}
              data-tile={t.id}
              data-available={interactive && isAvail}
              data-selected={isSel}
              onClick={() => interactive && isAvail && onSelect(t.id)}
            >
              <title>{`${t.cat ? CATEGORIES[t.cat as Category].label : "Headquarters"}${t.type !== "hq" ? ` — ${typeLabel}` : ""}`}</title>
              <polygon points={HEX} fill={base} stroke={isAvail ? C.ink : C.inkSoft} strokeOpacity={isAvail ? 0.85 : 0.35} strokeWidth={isAvail ? 1.6 : 1} />
              {!isAvail && claim === 0 && <polygon points={HEX} fill="url(#lg-locked)" />}
              {t.type === "caravan" && claim === 0 && <polygon points={HEX_INNER} fill="none" stroke="#8a6413" strokeWidth={1.6} strokeDasharray="2 3" opacity={0.85} />}
              {t.type === "fortress" && claim === 0 && <polygon points={HEX_INNER} fill="none" stroke={C.stone} strokeWidth={2} strokeDasharray="5 3" opacity={0.8} />}
              {t.type === "landmark" && claim === 0 && <polygon points={HEX_INNER} fill="none" stroke={C.gold} strokeWidth={1.6} opacity={0.9} />}
              {owned && (
                <g
                  key={r ? `r${r.fx}` : capFx ? `c${capFx}` : "o"}
                  className={r ? "lg-flip" : capFx ? "lg-claim" : ""}
                  style={r ? { animationDelay: `${r.delay}ms` } : undefined}
                >
                  <polygon points={HEX} fill={C.land} stroke={C.landDeep} strokeWidth={1.5} />
                  {claim === 3 && <polygon points={HEX} fill="url(#lg-hatch)" />}
                  {t.type === "landmark" && <polygon points={HEX_INNER} fill="none" stroke={C.goldLight} strokeWidth={2} />}
                  {t.type === "fortress" && <polygon points={HEX_INNER} fill="none" stroke={C.landLight} strokeWidth={2} strokeDasharray="5 3" />}
                  <polygon points={HEX} fill="url(#lg-sheen)" />
                </g>
              )}
              {claim === 1 && <polygon points={HEX} fill="url(#lg-sheen)" />}
              {isAvail && interactive && !isSel && <polygon className="lg-pulse" points={HEX} fill="none" stroke={C.gold} strokeWidth={2.4} pointerEvents="none" />}
              {isSel && <polygon points={HEX} fill="none" stroke={C.gold} strokeWidth={4.5} filter="url(#lg-glow)" pointerEvents="none" />}

              <g
                key={r ? `rc${r.fx}` : "c"}
                opacity={dim}
                pointerEvents="none"
                className={r ? "lg-flip" : undefined}
                style={r ? { animationDelay: `${r.delay}ms` } : undefined}
              >
                {claim === 1 ? (
                  <Flag x={-11} y={-14} width={22} height={22} color={C.cream} strokeWidth={2.2} fill={C.cream} fillOpacity={0.25} />
                ) : (
                  <>
                    <TypeMark type={t.type} color={owned ? C.goldLight : t.type === "landmark" ? "#8a6413" : t.type === "fortress" ? "#5b5446" : "#8a6413"} />
                    {Icon && <Icon x={-9} y={-11} width={18} height={18} color={fg} strokeWidth={2} />}
                    <text className="lg-label" y={18} textAnchor="middle" fontSize={8.5} fill={fg}>
                      {label}
                    </text>
                    {t.need > 1 && (
                      <g>
                        {Array.from({ length: t.need }, (_, i) => i).map((i) => (
                          <circle
                            key={i}
                            cx={(i - (t.need - 1) / 2) * 8}
                            cy={28}
                            r={2.6}
                            fill={owned || i < f ? (owned ? C.goldLight : t.type === "caravan" ? C.land : C.oxblood) : "none"}
                            stroke={owned ? C.goldLight : "#5b5446"}
                            strokeWidth={1.2}
                          />
                        ))}
                      </g>
                    )}
                  </>
                )}
              </g>
              {wrongFx && <polygon key={`w${wrongFx}`} className="lg-flash" points={HEX} fill={C.oxblood} pointerEvents="none" />}
            </g>
          </g>
        );
      })}

      {/* Empire border */}
      <path d={territory} fill="none" stroke={C.landDeep} strokeWidth={2.6} strokeLinecap="round" pointerEvents="none" opacity={0.9} />

      {/* Effects layer */}
      <g pointerEvents="none">
        {effects.map((fx) => {
          if (fx.kind === "capture") {
            const { x, y } = centers[fx.tile];
            const big = fx.type === "landmark" || fx.type === "fortress" || fx.type === "caravan";
            const color = fx.type === "landmark" ? C.gold : fx.type === "fortress" ? C.goldLight : fx.type === "supply" || fx.type === "caravan" ? C.wheat : C.landLight;
            const n = big ? 16 : 10;
            return (
              <g key={fx.id} transform={`translate(${x} ${y})`}>
                <polygon className="lg-ripple" points={HEX} fill="none" stroke={color} strokeWidth={3} />
                {big && <polygon className="lg-ripple" style={{ animationDelay: "120ms" }} points={HEX} fill="none" stroke={color} strokeWidth={2} />}
                {Array.from({ length: n }, (_, i) => {
                  const a = (i / n) * Math.PI * 2 + fx.id;
                  const dist = (big ? 58 : 42) + (i % 3) * 8;
                  return (
                    <circle
                      key={i}
                      className="lg-spark"
                      r={big ? 3.2 : 2.4}
                      fill={i % 2 ? color : C.cream}
                      style={{ "--dx": `${Math.cos(a) * dist}px`, "--dy": `${Math.sin(a) * dist}px` } as React.CSSProperties}
                    />
                  );
                })}
                <g className="lg-float">
                  <text y={-6} textAnchor="middle" fontSize={big ? 20 : 17} fontWeight={800} fill={C.ink} stroke={C.cream} strokeWidth={4} paintOrder="stroke" className="font-display">
                    +{fx.points}
                  </text>
                  {fx.bonusMs > 0 && (
                    <text y={14} textAnchor="middle" fontSize={13} fontWeight={800} fill={C.land} stroke={C.cream} strokeWidth={3.5} paintOrder="stroke">
                      +{fx.bonusMs / 1000}s
                    </text>
                  )}
                </g>
              </g>
            );
          }
          if (fx.kind === "encircle") {
            let k = 0;
            return (
              <g key={fx.id}>
                {fx.groups.map((g, gi) => (
                  <path key={gi} className="lg-lasso" d={outline(g)} fill="none" stroke={C.gold} strokeWidth={4} strokeLinecap="round" filter="url(#lg-glow)" />
                ))}
                {fx.groups.flat().map((id) => {
                  const { x, y } = centers[id];
                  const delay = LASSO_MS + k++ * FLIP_STEP_MS;
                  return (
                    <g key={id} transform={`translate(${x} ${y})`}>
                      <polygon className="lg-flash" style={{ animationDelay: `${delay}ms` }} points={HEX} fill={C.goldLight} />
                      <polygon className="lg-ripple" style={{ animationDelay: `${delay}ms` }} points={HEX} fill="none" stroke={C.gold} strokeWidth={2.5} />
                      <g className="lg-float" style={{ animationDelay: `${delay + 80}ms` }}>
                        <text y={-4} textAnchor="middle" fontSize={15} fontWeight={800} fill={C.landDeep} stroke={C.cream} strokeWidth={3.5} paintOrder="stroke">
                          +150
                        </text>
                      </g>
                    </g>
                  );
                })}
              </g>
            );
          }
          if (fx.kind === "progress") {
            const { x, y } = centers[fx.tile];
            return (
              <g key={fx.id} transform={`translate(${x} ${y})`}>
                <polygon className="lg-ripple" points={HEX} fill="none" stroke={C.oxblood} strokeWidth={2} />
                <g className="lg-float">
                  <text y={-4} textAnchor="middle" fontSize={15} fontWeight={800} fill={C.oxblood} stroke={C.cream} strokeWidth={3.5} paintOrder="stroke">
                    {fx.found}/{fx.need}
                  </text>
                </g>
              </g>
            );
          }
          return null;
        })}
      </g>
    </svg>
  );
});

export const FLIP_TIMING = { LASSO_MS, FLIP_STEP_MS };

/** Small static map for leaderboards and results. */
export function MiniMap({ claims, types, size = 96 }: { claims: Claim[]; types: TileType[]; size?: number }) {
  return (
    <svg viewBox={VIEWBOX} width={size} height={(size * (H + PAD * 2)) / (W + PAD * 2)} aria-hidden="true">
      {HEXES.map((h) => {
        const { x, y } = centers[h.id];
        const c = claims[h.id];
        const fill =
          c === 1 ? C.oxblood : c === 3 ? "#7fa58a" : c === 2 ? (types[h.id] === "landmark" ? C.gold : types[h.id] === "fortress" ? "#2f5139" : C.land) : "#e6d7b8";
        return <polygon key={h.id} points={HEX} transform={`translate(${x} ${y})`} fill={fill} stroke={c ? C.landDeep : "#cdbd9c"} strokeWidth={2} />;
      })}
    </svg>
  );
}
