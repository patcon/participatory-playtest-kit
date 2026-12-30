import { featureRoom, routeRoom } from "@workspace/room/server";
import { valenceWatchParty } from "@workspace/valence-watch-party/feature";

/** One watch party per session, named after the session uuid. */
export class ValenceWatchParty extends featureRoom(valenceWatchParty) {}

export default {
  fetch(request, _env, ctx): Promise<Response> {
    return (
      routeRoom(request, valenceWatchParty, ctx.exports.ValenceWatchParty) ??
      Promise.resolve(new Response("Not Found", { status: 404 }))
    );
  },
} satisfies ExportedHandler;
