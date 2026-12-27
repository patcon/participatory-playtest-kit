import { featureRoom, routeRoom } from "@workspace/room/server";
import { touchCanvas } from "@workspace/touch-canvas/feature";

/** One touch canvas per session, named after the session uuid. */
export class TouchCanvas extends featureRoom(touchCanvas) {}

export default {
  fetch(request, _env, ctx): Promise<Response> {
    return (
      routeRoom(request, touchCanvas, ctx.exports.TouchCanvas) ??
      Promise.resolve(new Response("Not Found", { status: 404 }))
    );
  },
} satisfies ExportedHandler;
