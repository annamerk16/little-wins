import { removeFriend } from "#domain";
import { noContent, notFound, sessionRequest } from "../../session-request";

type Context = { params: Promise<{ id: string }> };

export function DELETE(request: Request, { params }: Context) {
  return sessionRequest(request, async (userId) => {
    const { id } = await params;
    return await removeFriend(userId, id) ? noContent() : notFound();
  });
}
