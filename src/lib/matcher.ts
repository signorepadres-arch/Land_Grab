// Answer matching shared by the browser (instant feedback) and the server
// (replay verification), so both always agree.
//
// Forgiving on things that don't matter in a 90-second game: case, accents,
// punctuation, spacing, a leading "the", simple plurals and one-letter typos in
// longer answers. Strict on everything else.

export function normalize(s: string): string {
  let t = s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[’'`´]/g, "")
    .replace(/\+/g, " plus ")
    .replace(/#/g, " sharp ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  t = t.replace(/^(the|a|an) (?=\S+ \S)/, ""); // drop leading article only for multi-word answers
  t = t.replace(/^(the) (?=\S)/, "");
  return t.replace(/ /g, "");
}

function depluralize(s: string): string[] {
  const out: string[] = [];
  if (s.length > 3 && s.endsWith("es")) out.push(s.slice(0, -2));
  if (s.length > 3 && s.endsWith("s")) out.push(s.slice(0, -1));
  return out;
}

/** Damerau–Levenshtein (optimal string alignment) distance, capped: returns max + 1 once it's exceeded. */
export function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev2: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      cur.push(v);
      if (v < best) best = v;
    }
    if (best > max) return max + 1;
    prev2 = prev;
    prev = cur;
  }
  return Math.min(prev[b.length], max + 1);
}

// Generic trailing words people naturally leave off ("garter" for "garter snake")
// or add ("python snake"). Compared with the word removed on both sides.
const GENERIC_SUFFIXES = [
  "snake", "shark", "whale", "dolphin", "porpoise", "bear", "cat", "dog", "horse", "pony", "bird", "fish",
  "cheese", "pasta", "bread", "berry", "apple", "orange", "lemon", "lime", "pepper",
];

function stripGeneric(s: string): string {
  for (const w of GENERIC_SUFFIXES) {
    if (s.endsWith(w) && s.length - w.length >= 4) return s.slice(0, -w.length);
  }
  return s;
}

/** Precomputed normalized spellings for a prompt's answer entries. */
export type AnswerIndex = string[][];

export function buildIndex(entries: string[][]): AnswerIndex {
  return entries.map((e) => [...new Set(e.map(normalize).filter(Boolean))]);
}

/**
 * Returns the index of the matching answer entry, or -1.
 * Exact (normalized) matches win; then plurals; then a typo allowance
 * (1 edit for 5–8 characters, 2 for 9+), only if exactly one entry is that close
 * and the input isn't itself a known answer elsewhere in the library (`decoys`).
 */
export function matchAnswer(input: string, index: AnswerIndex, decoys: readonly string[] = []): number {
  const n = normalize(input);
  if (!n) return -1;
  for (let i = 0; i < index.length; i++) if (index[i].includes(n)) return i;
  const bare = stripGeneric(n);
  for (let i = 0; i < index.length; i++) {
    if (index[i].some((s) => stripGeneric(s) === bare && (bare !== n || s !== stripGeneric(s)))) return i;
  }
  const variants = depluralize(n);
  for (let i = 0; i < index.length; i++) {
    for (const s of index[i]) {
      if (variants.includes(s)) return i;
      if (depluralize(s).includes(n)) return i;
    }
  }
  // A real answer to some other prompt (e.g. "Gambia" when only "Zambia" is
  // valid) is a wrong answer, not a typo.
  if (n.length < 5 || decoys.includes(n)) return -1;
  const max = n.length >= 9 ? 2 : 1;
  let best = max + 1;
  let hit = -1;
  let tie = false;
  for (let i = 0; i < index.length; i++) {
    const forms = [...new Set(index[i].flatMap((x) => [x, stripGeneric(x)]))];
    for (const s of forms) {
      if (s.length < 5) continue;
      const d = editDistance(n, s, max);
      if (d < best) {
        best = d;
        hit = i;
        tie = false;
      } else if (d === best && hit !== i) {
        tie = true;
      }
    }
  }
  return best <= max && !tie ? hit : -1;
}
