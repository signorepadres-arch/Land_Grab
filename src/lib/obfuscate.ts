// Light obfuscation for the answer lists sent to the browser. This isn't
// security (a determined player could decode it, just as they could search the
// web); it keeps answers from being readable at a glance in dev tools. The
// leaderboard is protected by server-side replay, not by this.

function keystream(seed: number, n: number): Uint8Array {
  let x = seed >>> 0 || 0x9e3779b9;
  const out = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    out[i] = x & 0xff;
  }
  return out;
}

function toB64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

function fromB64(b64: string): Uint8Array {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

export function tileSeed(boardNumber: number, tile: number): number {
  return (boardNumber * 2654435761 + tile * 40503 + 12345) >>> 0;
}

export function encode(value: unknown, seed: number): string {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  const ks = keystream(seed, bytes.length);
  for (let i = 0; i < bytes.length; i++) bytes[i] ^= ks[i];
  return toB64(bytes);
}

export function decode<T>(b64: string, seed: number): T {
  const bytes = fromB64(b64);
  const ks = keystream(seed, bytes.length);
  for (let i = 0; i < bytes.length; i++) bytes[i] ^= ks[i];
  return JSON.parse(new TextDecoder().decode(bytes)) as T;
}
