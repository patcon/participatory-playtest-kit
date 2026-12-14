import { DemoRoom, routeDemoRoom } from "demo-shell/room";
import { featureRoom, routeRoom } from "room/server";
import { arrivals } from "arrivals/feature";

/** The arrivals app's room, one per demo session, named after the session uuid. */
export class Arrivals extends featureRoom(arrivals) {}

export { DemoRoom };

export default {
  fetch(request, _env, ctx): Promise<Response> {
    return (
      routeRoom(request, arrivals, ctx.exports.Arrivals) ??
      routeDemoRoom(request, ctx.exports.DemoRoom) ??
      Promise.resolve(new Response("Not Found", { status: 404 }))
    );
  },
} satisfies ExportedHandler;
