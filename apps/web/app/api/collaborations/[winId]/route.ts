import { respondToInvite, RespondInput } from "#domain";
import { noContent, notFound, parseBody, sessionRequest } from "../../session-request";

type Context = { params: Promise<{ winId: string }> };

export function POST(request: Request, { params }: Context) {
  return sessionRequest(request, async (userId) => {
    const body = await parseBody(request, RespondInput);
    if ("error" in body) return body.error;
    const { winId } = await params;
    return await respondToInvite(userId, winId, body.data.action === "accept") ? noContent() : notFound();
  });
}
