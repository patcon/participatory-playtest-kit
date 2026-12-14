import { featureRoom, routeRoom } from "room/server";
import { arrivals } from "../shared/arrivals.ts";

/** One arrivals room per session, named after the session uuid. */
export class Arrivals extends featureRoom(arrivals) {}

export default {
  fetch(request, _env, ctx): Promise<Response> {
    return (
      routeRoom(request, arrivals, ctx.exports.Arrivals) ??
      Promise.resolve(new Response("Not Found", { status: 404 }))
    );
  },
} satisfies ExportedHandler;
