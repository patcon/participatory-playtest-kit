import { DemoRoom, routeDemoRoom } from "@workspace/demo-shell/room";
import { featureRoom, routeRoom } from "@workspace/room/server";
import { arrivals } from "@workspace/arrivals/feature";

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
