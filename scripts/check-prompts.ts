// Validates the prompt library and generates sample boards.
//   npm run prompts:check
import { allPrompts, answerCount, CATEGORIES, parseAnswers } from "../src/lib/content";
import { generateBoard, tileAnswers } from "../src/lib/board";
import { normalize } from "../src/lib/matcher";

const prompts = allPrompts();
let problems = 0;
const byCat: Record<string, number[]> = {};
for (const p of prompts) {
  const entries = parseAnswers(p.a);
  (byCat[p.cat] ??= [0, 0, 0])[p.d - 1]++;
  if (!(p.cat in CATEGORIES)) (console.log(`✗ ${p.id}: unknown category ${p.cat}`), problems++);
  if (entries.length < 3) (console.log(`✗ ${p.id}: only ${entries.length} answers`), problems++);
  // The same spelling must not appear under two different entries.
  const owner = new Map<string, number>();
  entries.forEach((e, i) =>
    e.forEach((s) => {
      const n = normalize(s);
      if (!n) (console.log(`✗ ${p.id}: empty spelling in entry ${i}`), problems++);
      if (owner.has(n) && owner.get(n) !== i) (console.log(`✗ ${p.id}: "${s}" appears in two entries`), problems++);
      owner.set(n, i);
    }),
  );
}
console.log(`${prompts.length} prompts`);
for (const [c, d] of Object.entries(byCat)) console.log(`  ${c.padEnd(11)} easy ${d[0]}  medium ${d[1]}  hard ${d[2]}`);
console.log(`  fortress-capable: ${prompts.filter((p) => p.d <= 2 && answerCount(p) >= 15).length}`);

const t0 = Date.now();
const recent: string[][] = [];
for (let i = 0; i < 30; i++) {
  const d = new Date(Date.UTC(2026, 11, 9 + i)).toISOString().slice(0, 10);
  const b = generateBoard(d, i + 1, new Set(recent.flat()));
  recent.push(b.tiles.map((t) => t.promptId!).filter(Boolean));
  if (recent.length > 6) recent.shift();
  if (i === 0) {
    for (const t of b.tiles) if (t.a) tileAnswers(t.a);
    console.log(`decoys for board 1 computed in ${Date.now() - t0}ms`);
  }
}
console.log(`30 boards generated in ${Date.now() - t0}ms`);
if (problems) {
  console.log(`${problems} problem(s)`);
  process.exit(1);
}
