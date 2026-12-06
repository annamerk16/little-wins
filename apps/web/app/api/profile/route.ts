import { getProfile, ProfileName, updateProfileName } from "#domain";
import { privateHeaders, profileError, profileNotFound, profileRequest } from "./request";

export function GET(request: Request) {
  return profileRequest(request, async (userId) => {
    const profile = await getProfile(userId);
    return profile ? Response.json(profile, { headers: privateHeaders }) : profileNotFound();
  });
}

export function PATCH(request: Request) {
  return profileRequest(request, async (userId) => {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return profileError(400, "BAD_JSON", "Body must be valid JSON.");
    }
    const parsed = ProfileName.safeParse(body);
    if (!parsed.success) return profileError(400, "VALIDATION", parsed.error.issues[0].message);

    const profile = await updateProfileName(userId, parsed.data.name);
    return profile ? Response.json(profile, { headers: privateHeaders }) : profileNotFound();
  });
}
