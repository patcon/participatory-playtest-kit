import { featureRoom, routeRoom } from "@workspace/room/server";
import { valenceCanvas } from "@workspace/valence-canvas/feature";

/** One valence canvas per session, named after the session uuid. */
export class ValenceCanvas extends featureRoom(valenceCanvas) {}

export default {
  fetch(request, _env, ctx): Promise<Response> {
    return (
      routeRoom(request, valenceCanvas, ctx.exports.ValenceCanvas) ??
      Promise.resolve(new Response("Not Found", { status: 404 }))
    );
  },
} satisfies ExportedHandler;
