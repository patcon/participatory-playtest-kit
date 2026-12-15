import { featureRoom, routeRoom } from "@workspace/room/server";
import { matchmaking } from "@workspace/matchmaking/feature";

/** One matchmaking room per session, named after the session uuid. */
export class Matchmaking extends featureRoom(matchmaking) {}

export default {
  fetch(request, _env, ctx): Promise<Response> {
    return (
      routeRoom(request, matchmaking, ctx.exports.Matchmaking) ??
      Promise.resolve(new Response("Not Found", { status: 404 }))
    );
  },
} satisfies ExportedHandler;
