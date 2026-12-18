import { featureRoom, routeRoom } from "../../src/server.ts";
import { levels } from "./levels.ts";

/** The levels room, for the behaviour tests in ../derive.test.ts. */
export class Levels extends featureRoom(levels) {}

export default {
  fetch(request, _env, ctx): Promise<Response> {
    return (
      routeRoom(request, levels, ctx.exports.Levels) ??
      Promise.resolve(new Response("Not Found", { status: 404 }))
    );
  },
} satisfies ExportedHandler;

// What `cf workers types` would generate; written out so type checks don't need a build first.
declare global {
  namespace Cloudflare {
    interface GlobalProps {
      mainModule: { Levels: typeof Levels };
      durableNamespaces: "Levels";
    }
  }
}
