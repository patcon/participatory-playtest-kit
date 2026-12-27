import { routeRoom } from "@workspace/room/server";
import { tldraw } from "../../src/feature.ts";
import { TldrawRoom } from "../../src/server.ts";

/** The canvas's room alone, for the behaviour tests in ../server.test.ts. */
export { TldrawRoom };

export default {
  fetch(request, _env, ctx): Promise<Response> {
    return (
      routeRoom(request, tldraw, ctx.exports.TldrawRoom) ??
      Promise.resolve(new Response("Not Found", { status: 404 }))
    );
  },
} satisfies ExportedHandler;

// What `cf workers types` would generate; written out so type checks don't need a build first.
declare global {
  namespace Cloudflare {
    interface GlobalProps {
      mainModule: { TldrawRoom: typeof TldrawRoom };
      durableNamespaces: "TldrawRoom";
    }
  }
}
