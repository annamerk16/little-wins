import { inboxCount } from "#domain";
import { json, sessionRequest } from "../../session-request";

export function GET(request: Request) {
  return sessionRequest(request, async (userId) => json({ count: await inboxCount(userId) }));
}
