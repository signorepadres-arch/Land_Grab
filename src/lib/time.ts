// All puzzle dates are calendar dates in US Eastern Time (America/New_York),
// which handles daylight saving automatically via the IANA zone database.

export const PUZZLE_TZ = "America/New_York";

/** Returns the Eastern Time calendar date for `now` as YYYY-MM-DD. */
export function etDate(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: PUZZLE_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)!.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** Adds `days` to a YYYY-MM-DD date string (pure calendar arithmetic). */
export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

/** Offset in minutes of Eastern Time from UTC at the given instant (e.g. -300 or -240). */
function etOffsetMinutes(at: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: PUZZLE_TZ,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(at);
  const get = (t: string) => Number(parts.find((p) => p.type === t)!.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return Math.round((asUtc - at.getTime()) / 60000);
}

/** The instant of the next Eastern Time midnight after `now`. */
export function nextPuzzleAt(now: Date = new Date()): Date {
  const tomorrow = addDays(etDate(now), 1);
  const [y, m, d] = tomorrow.split("-").map(Number);
  // Guess using the current offset, then correct with the offset at that instant (DST-safe).
  let guess = Date.UTC(y, m - 1, d) - etOffsetMinutes(now) * 60000;
  guess = Date.UTC(y, m - 1, d) - etOffsetMinutes(new Date(guess)) * 60000;
  return new Date(guess);
}

export function formatPuzzleDate(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", {
    timeZone: "UTC",
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

/** Daily #1. Change this before launch if the first public day is later. */
export const LAUNCH_DATE = "2026-12-09";

/** Sequential map number for an Eastern Time date (launch day = 1). */
export function boardNumber(date: string): number {
  const [y1, m1, d1] = LAUNCH_DATE.split("-").map(Number);
  const [y2, m2, d2] = date.split("-").map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000) + 1;
}
