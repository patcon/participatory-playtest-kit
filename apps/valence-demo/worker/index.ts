import { DemoRoom, routeDemoRoom } from "@workspace/demo-shell/room";
import { featureRoom, routeRoom } from "@workspace/room/server";
import { valence } from "@workspace/valence/feature";

/** The valence room, one per demo session, named after the session uuid. */
export class Valence extends featureRoom(valence) {}

export { DemoRoom };

export default {
  fetch(request, _env, ctx): Promise<Response> {
    return (
      routeRoom(request, valence, ctx.exports.Valence) ??
      routeDemoRoom(request, ctx.exports.DemoRoom) ??
      Promise.resolve(new Response("Not Found", { status: 404 }))
    );
  },
} satisfies ExportedHandler;
