import { FriendEmail, NEUTRAL_REQUEST_MESSAGE, sendFriendRequest } from "#domain";
import { apiError, json, parseBody, sessionRequest } from "../../session-request";

export function POST(request: Request) {
  return sessionRequest(request, async (userId) => {
    const body = await parseBody(request, FriendEmail);
    if ("error" in body) return body.error;
    const result = await sendFriendRequest(userId, body.data.email);
    if (!result.ok) return apiError(400, "SELF", "You can't add yourself.");
    return json({ message: NEUTRAL_REQUEST_MESSAGE });
  });
}
