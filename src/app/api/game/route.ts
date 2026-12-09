import { handler } from "@/lib/api";
import { getAttempt, getBoard, getNickname, parseDate } from "@/lib/game";

export const GET = handler(async (req, { db, playerId }) => {
  const date = parseDate(req.nextUrl.searchParams.get("date"));
  const { publicBoard } = await getBoard(db, date);
  return {
    board: publicBoard,
    attempt: await getAttempt(db, playerId, date),
    nickname: await getNickname(db, playerId),
    serverNow: new Date().toISOString(),
  };
});
