import { getWinsRecap, RecapTimeZone } from "#domain";
import { privateHeaders, profileRequest } from "../request";

export function GET(request: Request) {
  return profileRequest(request, async (userId) => {
    const timeZone = RecapTimeZone.parse(new URL(request.url).searchParams.get("timeZone"));
    return Response.json(await getWinsRecap(userId, timeZone), { headers: privateHeaders });
  });
}
