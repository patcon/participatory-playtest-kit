import { DemoRoom, routeDemoRoom } from "demo-shell/room";
import { featureRoom, routeRoom } from "room/server";
import { counter } from "arrivals/feature";

/** The counter app's room, one per demo session, named after the session uuid. */
export class Counter extends featureRoom(counter) {}

export { DemoRoom };

export default {
  fetch(request, _env, ctx): Promise<Response> {
    return (
      routeRoom(request, counter, ctx.exports.Counter) ??
      routeDemoRoom(request, ctx.exports.DemoRoom) ??
      Promise.resolve(new Response("Not Found", { status: 404 }))
    );
  },
} satisfies ExportedHandler;
