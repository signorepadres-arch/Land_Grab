# Landgrab

**Knowledge is territory.** A daily 90-second territory-conquest trivia game. Everyone gets the same hex map; conquer land by naming one valid answer to each territory's prompt, and surround unclaimed land to capture it for free.

Built with Next.js (App Router), TypeScript, Tailwind CSS and Postgres (Supabase), deployed on Vercel: the same stack as Double Down.

## Rules (v1)

- 37-hex board, HQ in the centre, 90 seconds. Attack any territory bordering your land.
- Wrong answer: −3s (repeating the same wrong answer is free). Switching territories is free.
- **Encirclement:** unclaimed tiles that can no longer reach the map's edge through unclaimed land are captured automatically (+150 each). Rim tiles can never be encircled.
- Specials: **Landmark** (d3 prompt, 250), **Fortress** (3 different answers, 400), **Supply depot** (100 + 5s), **Supply caravan** (2 different answers, 150 + 10s, middle ring only).
- Total conquest: +500 plus 10 per second left.

### Why full conquest is hard
The rim (18 tiles) can't be encircled and holds 5 of the 6 landmarks and 3 of the 4 fortresses. A full sweep needs roughly 25 correct answers (several of them hard, nine of them fortress answers) in at most 105 seconds. Prompts also get harder outward: ring 1 is easy, the rim medium/hard. Tune it in `LAYOUT` and `poolFor` in `src/lib/board.ts`, and `RULES` in `src/lib/engine.ts`.

## How it works

- **Instant, fair validation.** Each tile's answer list is sent to the browser lightly obfuscated, so feedback is immediate (no network round trip in a 90-second game). The browser and server share one rules engine (`src/lib/engine.ts`) and one matcher (`src/lib/matcher.ts`).
- **Server-verified scores.** When the clock ends, the browser submits its move log. The server replays it from scratch against the stored board, checks timestamps against its own clock (the clock starts when you press start and can't be reset), and records the official score. Finishes arriving more than 20s late are kept but unranked.
- **Forgiving matching:** case, accents, punctuation, spacing, leading "the", plurals, and 1–2 letter typos on longer answers. A typo is *not* accepted if the input is a real answer elsewhere in the library (e.g. "Gambia" isn't read as "Zambia"); these "decoys" are precomputed per tile.
- **Daily board.** Generated deterministically from the date, avoiding prompts used in the previous 6 days, and stored in `lg.boards` on first request so deploys can't change a live map. A daily Vercel cron (`/api/health`, just after midnight ET) pre-builds it.
- **Database.** Everything lives in a private `lg` schema with RLS enabled, so Landgrab can share a Supabase project with Double Down or use its own.
- Wrong answers are stored per attempt (`lg.attempts.misses`) so you can find valid answers the lists are missing.

## Content

Prompts live in `src/lib/content/`:
- `geo.ts`: structured country/state data that generates prompts (continents, borders, starting letters, US state sets, capitals…)
- `culture.ts`, `world.ts`, `knowledge.ts`: hand-written prompts. `a` is `"answer|alias; answer2|alias2"`, `d` is difficulty 1–3.

```bash
npm run prompts:check   # validates the library and generates 30 sample boards
```

There are ~500 prompts now. Rotation (`rotationExclude` in `src/lib/board.ts`) avoids every prompt used on recent days, going back as far as the library allows, so nothing repeats within ~12 days at this size; ~1,100 prompts gets about a month. Growing the library (especially hard landmark prompts and easy Space/TV/Music prompts) is the main content job before launch.

## Local development

```bash
npm install
npm run dev        # http://localhost:3000 (embedded Postgres in .data/, no setup)
npm test           # engine + full server flow
npm run typecheck && npm run lint
```

## Deploying (Vercel + Supabase)

1. Import this repo into Vercel (framework preset: Next.js).
2. **Storage → Connect Database → Supabase**: either a new project or Double Down's (the `lg` schema keeps them separate). This sets `POSTGRES_URL` and `POSTGRES_URL_NON_POOLING`.
3. Add `SESSION_SECRET` (32+ random chars: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`) and optionally `NEXT_PUBLIC_SITE_URL`.
4. Deploy. The build applies migrations automatically.

Map #1 is `LAUNCH_DATE` in `src/lib/time.ts` (currently 2026-12-09); change it to your real launch day.

## Reviewing rejected answers

Set `ADMIN_PASSWORD` in Vercel, then visit `/admin`. It lists the most common wrong answers from the last 14 days. **Accept** adds the answer for future maps and patches today's map immediately (optionally as another spelling of an existing answer, so it doesn't count separately on fortresses and caravans). **Dismiss** hides it.

## Not in v1 (ideas)
Accounts/friend groups (reuse Double Down's), replays of other players' conquests, an admin page for reviewing misses, archive/practice of past maps.
