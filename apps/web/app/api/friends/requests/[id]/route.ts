import { respondToFriendRequest, RespondInput } from "#domain";
import { noContent, notFound, parseBody, sessionRequest } from "../../../session-request";

type Context = { params: Promise<{ id: string }> };

export function POST(request: Request, { params }: Context) {
  return sessionRequest(request, async (userId) => {
    const body = await parseBody(request, RespondInput);
    if ("error" in body) return body.error;
    const { id } = await params;
    return await respondToFriendRequest(userId, id, body.data.action === "accept") ? noContent() : notFound();
  });
}
