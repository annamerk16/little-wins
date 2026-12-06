import { AuthUnavailableError, currentUserId } from "#auth";
import { mutationOriginAllowed } from "#auth/http";
import { log } from "#log";

export const privateHeaders = { "Cache-Control": "private, no-store" };

export function profileError(status: number, code: string, message: string) {
  return Response.json({ error: { code, message } }, { status, headers: privateHeaders });
}

export function profileNotFound() {
  return profileError(404, "NOT_FOUND", "Profile not found.");
}

export async function profileRequest(request: Request, action: (userId: string) => Promise<Response>) {
  try {
    const userId = await currentUserId(request);
    if (!userId) return profileError(401, "UNAUTHENTICATED", "Sign in required.");
    if (request.method !== "GET" && !mutationOriginAllowed(request)) {
      return profileError(403, "BAD_ORIGIN", "Request origin is not allowed.");
    }
    return await action(userId);
  } catch (err) {
    if (err instanceof AuthUnavailableError) {
      return profileError(503, "AUTH_UNAVAILABLE", "Authentication is temporarily unavailable.");
    }
    log.error({ err, method: request.method, route: new URL(request.url).pathname }, "Profile request failed");
    return profileError(500, "INTERNAL_ERROR", "Unable to complete the profile request.");
  }
}
