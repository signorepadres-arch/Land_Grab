import { BATCH2 } from "./batch2";
import { CULTURE } from "./culture";
import { geoPrompts } from "./geo";
import { KNOWLEDGE } from "./knowledge";
import { parseAnswers, type Prompt } from "./types";
import { WORLD } from "./world";

export { CATEGORIES, parseAnswers } from "./types";
export type { Category, Prompt } from "./types";

let cache: Prompt[] | null = null;

/** The full prompt library (server-side only: answers never ship as a bundle). */
export function allPrompts(): Prompt[] {
  if (!cache) {
    const list = [...geoPrompts(), ...CULTURE, ...WORLD, ...KNOWLEDGE, ...BATCH2];
    const seen = new Set<string>();
    for (const p of list) {
      if (seen.has(p.id)) throw new Error(`Duplicate prompt id: ${p.id}`);
      seen.add(p.id);
    }
    cache = list;
  }
  return cache;
}

export function answerCount(p: Prompt): number {
  return parseAnswers(p.a).length;
}
