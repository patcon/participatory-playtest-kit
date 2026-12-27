import { DemoRoom, routeDemoRoom } from "@workspace/demo-shell/room";
import { featureRoom, routeRoom } from "@workspace/room/server";
import { valenceCanvas } from "@workspace/valence-canvas/feature";

/** The valence canvas's room, one per demo session, named after the session uuid. */
export class ValenceCanvas extends featureRoom(valenceCanvas) {}

export { DemoRoom };

export default {
  fetch(request, _env, ctx): Promise<Response> {
    return (
      routeRoom(request, valenceCanvas, ctx.exports.ValenceCanvas) ??
      routeDemoRoom(request, ctx.exports.DemoRoom) ??
      Promise.resolve(new Response("Not Found", { status: 404 }))
    );
  },
} satisfies ExportedHandler;
