// Hexagonal board geometry (axial coordinates, pointy-top hexes).
// Tiles are numbered in reading order (top row first, left to right) so the
// share grid can be printed row by row.

export const RADIUS = 3;

export interface Hex {
  id: number;
  q: number;
  r: number;
  ring: number;
}

export const HEXES: Hex[] = (() => {
  const out: Hex[] = [];
  for (let r = -RADIUS; r <= RADIUS; r++) {
    for (let q = -RADIUS; q <= RADIUS; q++) {
      const s = -q - r;
      if (Math.abs(s) > RADIUS) continue;
      out.push({ id: out.length, q, r, ring: Math.max(Math.abs(q), Math.abs(r), Math.abs(s)) });
    }
  }
  return out;
})();

export const TILE_COUNT = HEXES.length; // 37
const index = new Map(HEXES.map((h) => [`${h.q},${h.r}`, h.id]));
export const HQ = index.get("0,0")!;

const DIRS = [
  [1, 0],
  [1, -1],
  [0, -1],
  [-1, 0],
  [-1, 1],
  [0, 1],
];

export const NEIGHBORS: number[][] = HEXES.map((h) =>
  DIRS.map(([dq, dr]) => index.get(`${h.q + dq},${h.r + dr}`)).filter((n): n is number => n !== undefined),
);

export const isEdge = (id: number) => HEXES[id].ring === RADIUS;

export const ROWS: number[][] = (() => {
  const rows: number[][] = [];
  for (const h of HEXES) (rows[h.r + RADIUS] ??= []).push(h.id);
  return rows;
})();

export function hexDistance(a: number, b: number): number {
  const A = HEXES[a];
  const B = HEXES[b];
  return Math.max(Math.abs(A.q - B.q), Math.abs(A.r - B.r), Math.abs(A.q + A.r - B.q - B.r));
}

/** Pixel centre of a hex for a given size (distance from centre to a corner). */
export function hexCenter(id: number, size: number): { x: number; y: number } {
  const h = HEXES[id];
  return { x: size * Math.sqrt(3) * (h.q + h.r / 2), y: size * 1.5 * h.r };
}

export function hexCorners(cx: number, cy: number, size: number): [number, number][] {
  return Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 180) * (60 * i - 30);
    return [cx + size * Math.cos(a), cy + size * Math.sin(a)];
  });
}
