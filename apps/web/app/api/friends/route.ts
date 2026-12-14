import { listFriends } from "#domain";
import { json, sessionRequest } from "../session-request";

export function GET(request: Request) {
  return sessionRequest(request, async (userId) => json({ friends: await listFriends(userId) }));
}
