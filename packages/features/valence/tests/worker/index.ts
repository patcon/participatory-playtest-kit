import { featureRoom, routeRoom } from "@workspace/room/server";
import { valence } from "../../src/feature.ts";

/** The valence room alone, for the behaviour tests in ../server.test.ts. */
export class Valence extends featureRoom(valence) {}

export default {
  fetch(request, _env, ctx): Promise<Response> {
    return (
      routeRoom(request, valence, ctx.exports.Valence) ??
      Promise.resolve(new Response("Not Found", { status: 404 }))
    );
  },
} satisfies ExportedHandler;

// What `cf workers types` would generate; written out so type checks don't need a build first.
declare global {
  namespace Cloudflare {
    interface GlobalProps {
      mainModule: { Valence: typeof Valence };
      durableNamespaces: "Valence";
    }
  }
}
