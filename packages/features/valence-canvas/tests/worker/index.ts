import { featureRoom, routeRoom } from "@workspace/room/server";
import { valenceCanvas } from "../../src/feature.ts";

/** The valence canvas's room alone, for the behaviour tests in ../server.test.ts. */
export class ValenceCanvas extends featureRoom(valenceCanvas) {}

export default {
  fetch(request, _env, ctx): Promise<Response> {
    return (
      routeRoom(request, valenceCanvas, ctx.exports.ValenceCanvas) ??
      Promise.resolve(new Response("Not Found", { status: 404 }))
    );
  },
} satisfies ExportedHandler;

// What `cf workers types` would generate; written out so type checks don't need a build first.
declare global {
  namespace Cloudflare {
    interface GlobalProps {
      mainModule: { ValenceCanvas: typeof ValenceCanvas };
      durableNamespaces: "ValenceCanvas";
    }
  }
}
