"use client";

const COLORS = ["#C4952F", "#ECD391", "#4E7C5B", "#B5CFAE", "#9A3B2C", "#FAF5E9"];

// Deterministic pseudo-random layout (keeps rendering pure).
const rnd = (i: number, k: number) => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return x - Math.floor(x);
};
const PIECES = Array.from({ length: 40 }, (_, i) => ({
  left: rnd(i, 1) * 100,
  delay: rnd(i, 2) * 0.6,
  duration: 1.9 + rnd(i, 3) * 1.4,
  dx: (rnd(i, 4) - 0.5) * 180,
  rot: (rnd(i, 5) > 0.5 ? 1 : -1) * (180 + rnd(i, 6) * 360),
  color: COLORS[i % COLORS.length],
  w: 8 + rnd(i, 7) * 7,
}));

/** A shower of tiny hexagons. Hidden for reduced-motion users. */
export function Celebration() {
  return (
    <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden motion-reduce:hidden" aria-hidden="true">
      {PIECES.map((p, i) => (
        <svg
          key={i}
          viewBox="0 0 10 11.5"
          className="absolute top-0"
          style={
            {
              left: `${p.left}%`,
              width: p.w,
              animation: `lg-fall ${p.duration}s cubic-bezier(.25,.6,.4,1) ${p.delay}s both`,
              "--dx": `${p.dx}px`,
              "--rot": `${p.rot}deg`,
            } as React.CSSProperties
          }
        >
          <polygon points="5,0 10,2.9 10,8.6 5,11.5 0,8.6 0,2.9" fill={p.color} stroke="#2b2620" strokeOpacity="0.4" strokeWidth="0.8" />
        </svg>
      ))}
    </div>
  );
}
