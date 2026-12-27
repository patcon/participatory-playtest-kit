import { featureRoom, routeRoom } from "@workspace/room/server";
import { touchCanvas } from "../../src/feature.ts";

/** The touch canvas's room alone, for the behaviour tests in ../server.test.ts. */
export class TouchCanvas extends featureRoom(touchCanvas) {}

export default {
  fetch(request, _env, ctx): Promise<Response> {
    return (
      routeRoom(request, touchCanvas, ctx.exports.TouchCanvas) ??
      Promise.resolve(new Response("Not Found", { status: 404 }))
    );
  },
} satisfies ExportedHandler;

// What `cf workers types` would generate; written out so type checks don't need a build first.
declare global {
  namespace Cloudflare {
    interface GlobalProps {
      mainModule: { TouchCanvas: typeof TouchCanvas };
      durableNamespaces: "TouchCanvas";
    }
  }
}
