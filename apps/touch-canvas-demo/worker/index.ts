import { DemoRoom, routeDemoRoom } from "@workspace/demo-shell/room";
import { featureRoom, routeRoom } from "@workspace/room/server";
import { touchCanvas } from "@workspace/touch-canvas/feature";

/** The touch canvas's room, one per demo session, named after the session uuid. */
export class TouchCanvas extends featureRoom(touchCanvas) {}

export { DemoRoom };

export default {
  fetch(request, _env, ctx): Promise<Response> {
    return (
      routeRoom(request, touchCanvas, ctx.exports.TouchCanvas) ??
      routeDemoRoom(request, ctx.exports.DemoRoom) ??
      Promise.resolve(new Response("Not Found", { status: 404 }))
    );
  },
} satisfies ExportedHandler;
