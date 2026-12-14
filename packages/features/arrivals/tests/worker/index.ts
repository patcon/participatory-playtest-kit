import { featureRoom, routeRoom } from "@workspace/room/server";
import { arrivals } from "../../src/feature.ts";

/** The arrivals room alone, for the behaviour tests in ../server.test.ts. */
export class Arrivals extends featureRoom(arrivals) {}

export default {
  fetch(request, _env, ctx): Promise<Response> {
    return (
      routeRoom(request, arrivals, ctx.exports.Arrivals) ??
      Promise.resolve(new Response("Not Found", { status: 404 }))
    );
  },
} satisfies ExportedHandler;

// What `cf workers types` would generate; written out so type checks don't need a build first.
declare global {
  namespace Cloudflare {
    interface GlobalProps {
      mainModule: { Arrivals: typeof Arrivals };
      durableNamespaces: "Arrivals";
    }
  }
}
