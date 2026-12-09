import { ImageResponse } from "next/og";

export const alt = "Landgrab: Knowledge is territory.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const hex = (cx: number, cy: number, r: number) =>
  Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 180) * (60 * i - 30);
    return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
  }).join(" ");

// A small decorative map: green = conquered, gold = landmark, red = HQ.
const CELLS: [number, number, string][] = [
  [0, 0, "#9A3B2C"], [1, 0, "#4E7C5B"], [-1, 0, "#4E7C5B"], [0, -1, "#4E7C5B"], [1, -1, "#7FA58A"], [-1, 1, "#4E7C5B"],
  [0, 1, "#E6D7B8"], [2, -1, "#C4952F"], [-2, 1, "#E6D7B8"], [2, 0, "#E6D7B8"], [-1, -1, "#E6D7B8"], [1, 1, "#E6D7B8"], [-2, 0, "#E6D7B8"], [0, -2, "#4E7C5B"], [1, -2, "#E6D7B8"], [0, 2, "#E6D7B8"], [-1, 2, "#C4952F"], [2, -2, "#E6D7B8"], [-2, 2, "#E6D7B8"],
];

export default function OgImage() {
  const s = 46;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", background: "#F1E7D2", padding: "0 90px", fontFamily: "serif" }}>
        <div style={{ display: "flex", flexDirection: "column", color: "#2B2620" }}>
          <div style={{ fontSize: 132, fontWeight: 900, letterSpacing: -5 }}>LANDGRAB.</div>
          <div style={{ fontSize: 44, color: "#6B6152", marginTop: 6, fontStyle: "italic" }}>Knowledge is territory.</div>
          <div style={{ fontSize: 30, color: "#6B6152", marginTop: 34, fontFamily: "sans-serif" }}>90 seconds. One map. How much can you conquer?</div>
        </div>
        <svg width="380" height="400" viewBox="-200 -210 400 420">
          {CELLS.map(([q, r, fill], i) => (
            <polygon key={i} points={hex(s * Math.sqrt(3) * (q + r / 2), s * 1.5 * r, s - 3)} fill={fill} stroke="#36593F" strokeWidth="3" />
          ))}
        </svg>
      </div>
    ),
    size,
  );
}
