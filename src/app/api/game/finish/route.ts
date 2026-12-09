import { handler, readJson } from "@/lib/api";
import { finishAttempt, parseDate } from "@/lib/game";

export const POST = handler(async (req, { db, playerId }) => {
  const body = await readJson<{ date?: string; moves?: unknown }>(req);
  return { attempt: await finishAttempt(db, playerId, parseDate(body.date), body.moves) };
});
