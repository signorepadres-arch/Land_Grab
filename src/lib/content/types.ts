import { normalize } from "../matcher";

export const CATEGORIES = {
  geography: { label: "Geography", short: "GEO" },
  movies: { label: "Movies", short: "FILM" },
  sports: { label: "Sports", short: "SPORT" },
  food: { label: "Food", short: "FOOD" },
  music: { label: "Music", short: "MUSIC" },
  business: { label: "Business", short: "BIZ" },
  science: { label: "Science", short: "SCI" },
  history: { label: "History", short: "HIST" },
  animals: { label: "Animals", short: "ANIMAL" },
  technology: { label: "Technology", short: "TECH" },
  cars: { label: "Cars", short: "CARS" },
  television: { label: "Television", short: "TV" },
  literature: { label: "Literature", short: "BOOKS" },
  space: { label: "Space", short: "SPACE" },
} as const;

export type Category = keyof typeof CATEGORIES;

/**
 * A prompt with many valid answers.
 * d: 1 = easy (inner ring), 2 = medium, 3 = hard (landmark material).
 * a: one entry per valid answer; aliases for the same answer separated by "|".
 *    Written as a single string with entries separated by ";".
 */
export interface Prompt {
  id: string;
  cat: Category;
  q: string;
  d: 1 | 2 | 3;
  a: string;
}

/**
 * Parsed answer entries: each entry is a list of accepted spellings. A spelling
 * that already belongs to an earlier entry is dropped (so "Kb" can't count as
 * a second answer after "KB"), and entries left empty are removed.
 */
export function parseAnswers(a: string): string[][] {
  const seen = new Set<string>();
  const out: string[][] = [];
  for (const raw of a.split(";")) {
    const entry = raw
      .split("|")
      .map((s) => s.trim())
      .filter((s) => {
        const n = normalize(s);
        if (!n || seen.has(n)) return false;
        seen.add(n);
        return true;
      });
    if (entry.length) out.push(entry);
  }
  return out;
}
