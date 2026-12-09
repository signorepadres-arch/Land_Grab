import type { Claim, TileType } from "./engine";
import { ROWS, RADIUS } from "./hex";

export function cellEmoji(claim: Claim, type: TileType): string {
  if (claim === 1) return "🚩";
  if (claim === 0) return "⬜";
  if (claim === 3) return "🟦";
  if (type === "landmark") return "🟨";
  if (type === "fortress") return "🟧";
  return "🟩";
}

/** The map as hex-staggered emoji rows (en spaces give the half-tile offset). */
export function emojiMap(claims: readonly Claim[], types: readonly TileType[]): string {
  const width = RADIUS * 2 + 1;
  return ROWS.map((row) => " ".repeat(width - row.length) + row.map((id) => cellEmoji(claims[id], types[id])).join("")).join("\n");
}

export function shareText(o: {
  number: number;
  score: number;
  territory: number;
  encircled: number;
  complete: boolean;
  claims: readonly Claim[];
  types: readonly TileType[];
  url: string;
  practice?: boolean;
}): string {
  const head = `Landgrab #${o.number}${o.practice ? " (practice)" : ""} 🚩 ${o.score.toLocaleString("en-US")} pts`;
  const sub = o.complete ? "TOTAL CONQUEST · 36/36" : `${o.territory}/36 conquered${o.encircled ? ` · ${o.encircled} encircled` : ""}`;
  return `${head}\n${sub}\n\n${emojiMap(o.claims, o.types)}\n\n${o.url}`;
}
