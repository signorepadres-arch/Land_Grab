import { handler, readJson } from "@/lib/api";
import { setNickname } from "@/lib/game";

export const POST = handler(async (req, { db, playerId }) => {
  const body = await readJson<{ nickname?: string }>(req);
  return { nickname: await setNickname(db, playerId, body.nickname) };
});
