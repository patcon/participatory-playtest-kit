import { featureRoom, routeRoom } from "@workspace/room/server";
import { seatMap } from "../../src/feature.ts";

/** The seat map's room alone, for the behaviour tests in ../server.test.ts. */
export class SeatMap extends featureRoom(seatMap) {}

export default {
  fetch(request, _env, ctx): Promise<Response> {
    return (
      routeRoom(request, seatMap, ctx.exports.SeatMap) ??
      Promise.resolve(new Response("Not Found", { status: 404 }))
    );
  },
} satisfies ExportedHandler;

// What `cf workers types` would generate; written out so type checks don't need a build first.
declare global {
  namespace Cloudflare {
    interface GlobalProps {
      mainModule: { SeatMap: typeof SeatMap };
      durableNamespaces: "SeatMap";
    }
  }
}
