// Shared entry ritual for the friends and collaboration routes (docs/specs/web.md):
// verified session → origin check on mutations → handler, with one error shape.
import { AuthUnavailableError, currentUserId } from "#auth";
import { mutationOriginAllowed } from "#auth/http";
import { log } from "#log";

const headers = { "Cache-Control": "private, no-store" };

export function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers });
}

export function noContent() {
  return new Response(null, { status: 204, headers });
}

export function apiError(status: number, code: string, message: string) {
  return json({ error: { code, message } }, status);
}

export const notFound = () => apiError(404, "NOT_FOUND", "Not found.");

export async function sessionRequest(request: Request, action: (userId: string) => Promise<Response>) {
  try {
    const userId = await currentUserId(request);
    if (!userId) return apiError(401, "UNAUTHENTICATED", "Sign in required.");
    if (request.method !== "GET" && !mutationOriginAllowed(request)) {
      return apiError(403, "BAD_ORIGIN", "Request origin is not allowed.");
    }
    return await action(userId);
  } catch (err) {
    if (err instanceof AuthUnavailableError) {
      return apiError(503, "AUTH_UNAVAILABLE", "Authentication is temporarily unavailable.");
    }
    log.error({ err, method: request.method, route: new URL(request.url).pathname }, "Request failed");
    return apiError(500, "INTERNAL_ERROR", "Something went wrong. Please try again.");
  }
}

// Parses a JSON body with a shared schema; returns the data or a 400 response.
type Schema<T> = {
  safeParse(input: unknown): { success: true; data: T } | { success: false; error: { issues: { message: string }[] } };
};

export async function parseBody<T>(request: Request, schema: Schema<T>)
  : Promise<{ data: T } | { error: Response }> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return { error: apiError(400, "BAD_JSON", "Body must be valid JSON.") };
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return { error: apiError(400, "VALIDATION", parsed.error.issues[0]?.message ?? "Invalid input.") };
  return { data: parsed.data };
}
