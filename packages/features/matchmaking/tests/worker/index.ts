import { featureRoom, routeRoom } from "@workspace/room/server";
import { matchmaking } from "../../src/feature.ts";

/** The matchmaking room alone, for the behaviour tests in ../server.test.ts. */
export class Matchmaking extends featureRoom(matchmaking) {}

export default {
  fetch(request, _env, ctx): Promise<Response> {
    return (
      routeRoom(request, matchmaking, ctx.exports.Matchmaking) ??
      Promise.resolve(new Response("Not Found", { status: 404 }))
    );
  },
} satisfies ExportedHandler;

// What `cf workers types` would generate; written out so type checks don't need a build first.
declare global {
  namespace Cloudflare {
    interface GlobalProps {
      mainModule: { Matchmaking: typeof Matchmaking };
      durableNamespaces: "Matchmaking";
    }
  }
}
