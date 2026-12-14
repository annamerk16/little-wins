import { getInbox } from "#domain";
import { json, sessionRequest } from "../session-request";

export function GET(request: Request) {
  return sessionRequest(request, async (userId) => json(await getInbox(userId)));
}
