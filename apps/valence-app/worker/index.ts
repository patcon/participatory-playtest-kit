import { featureRoom, routeRoom } from "@workspace/room/server";
import { valence } from "@workspace/valence/feature";

/** One valence room per session, named after the session uuid. */
export class Valence extends featureRoom(valence) {}

export default {
  fetch(request, _env, ctx): Promise<Response> {
    return (
      routeRoom(request, valence, ctx.exports.Valence) ??
      Promise.resolve(new Response("Not Found", { status: 404 }))
    );
  },
} satisfies ExportedHandler;
