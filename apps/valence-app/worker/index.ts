import { featureRoom, routeRoom } from "@workspace/room/server";
import { counter } from "@workspace/valence/feature";

/** One counter per session, named after the session uuid. */
export class Counter extends featureRoom(counter) {}

export default {
  fetch(request, _env, ctx): Promise<Response> {
    return (
      routeRoom(request, counter, ctx.exports.Counter) ??
      Promise.resolve(new Response("Not Found", { status: 404 }))
    );
  },
} satisfies ExportedHandler;
