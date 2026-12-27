import { featureRoom, routeRoom } from "../../src/server.ts";
import { cursors } from "./cursors.ts";
import { levels } from "./levels.ts";
import { snaps } from "./snaps.ts";

/** The cursors room, for ../share.test.ts. */
export class Cursors extends featureRoom(cursors) {}

/** The levels room, for the behaviour tests in ../derive.test.ts. */
export class Levels extends featureRoom(levels) {}

/** The snaps room, for ../timer.test.ts. */
export class Snaps extends featureRoom(snaps) {}

export default {
  fetch(request, _env, ctx): Promise<Response> {
    return (
      routeRoom(request, cursors, ctx.exports.Cursors) ??
      routeRoom(request, levels, ctx.exports.Levels) ??
      routeRoom(request, snaps, ctx.exports.Snaps) ??
      Promise.resolve(new Response("Not Found", { status: 404 }))
    );
  },
} satisfies ExportedHandler;

// What `cf workers types` would generate; written out so type checks don't need a build first.
declare global {
  namespace Cloudflare {
    interface GlobalProps {
      mainModule: { Cursors: typeof Cursors; Levels: typeof Levels; Snaps: typeof Snaps };
      durableNamespaces: "Cursors" | "Levels" | "Snaps";
    }
  }
}
