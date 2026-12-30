import { featureRoom, routeRoom } from "@workspace/room/server";
import { valenceWatchParty } from "../../src/feature.ts";

/** The valence watch party's room alone, for the behaviour tests in ../server.test.ts. */
export class ValenceWatchParty extends featureRoom(valenceWatchParty) {}

export default {
  fetch(request, _env, ctx): Promise<Response> {
    return (
      routeRoom(request, valenceWatchParty, ctx.exports.ValenceWatchParty) ??
      Promise.resolve(new Response("Not Found", { status: 404 }))
    );
  },
} satisfies ExportedHandler;

// What `cf workers types` would generate; written out so type checks don't need a build first.
declare global {
  namespace Cloudflare {
    interface GlobalProps {
      mainModule: { ValenceWatchParty: typeof ValenceWatchParty };
      durableNamespaces: "ValenceWatchParty";
    }
  }
}
