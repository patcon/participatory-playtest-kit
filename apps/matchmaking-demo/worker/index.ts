import { DemoRoom, routeDemoRoom } from "@workspace/demo-shell/room";
import { featureRoom, routeRoom } from "@workspace/room/server";
import { matchmaking } from "@workspace/matchmaking/feature";

/** The matchmaking room, one per demo session, named after the session uuid. */
export class Matchmaking extends featureRoom(matchmaking) {}

export { DemoRoom };

export default {
  fetch(request, _env, ctx): Promise<Response> {
    return (
      routeRoom(request, matchmaking, ctx.exports.Matchmaking) ??
      routeDemoRoom(request, ctx.exports.DemoRoom) ??
      Promise.resolve(new Response("Not Found", { status: 404 }))
    );
  },
} satisfies ExportedHandler;
