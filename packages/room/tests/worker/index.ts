import { featureRoom, routeRoom } from "../../src/server.ts";
import { cursors } from "./cursors.ts";
import { levels } from "./levels.ts";
import { pointers } from "./pointers.ts";
import { snaps } from "./snaps.ts";
import { OLD_STATE, upgraded } from "./upgraded.ts";

/** The cursors room, for ../share.test.ts. */
export class Cursors extends featureRoom(cursors) {}

/** The levels room, for the behaviour tests in ../derive.test.ts. */
export class Levels extends featureRoom(levels) {}

/** The pointers room, for ../host-streams.test.ts. */
export class Pointers extends featureRoom(pointers) {}

/** The snaps room, for ../timer.test.ts. */
export class Snaps extends featureRoom(snaps) {}

/** The upgraded room, for ../upgraded.test.ts, which starts with what it saved before the upgrade. */
export class Upgraded extends featureRoom(upgraded) {
  override async onStart(): Promise<void> {
    this.setState(OLD_STATE);
    await super.onStart();
  }
}

export default {
  fetch(request, _env, ctx): Promise<Response> {
    return (
      routeRoom(request, cursors, ctx.exports.Cursors) ??
      routeRoom(request, levels, ctx.exports.Levels) ??
      routeRoom(request, pointers, ctx.exports.Pointers) ??
      routeRoom(request, snaps, ctx.exports.Snaps) ??
      routeRoom(request, upgraded, ctx.exports.Upgraded) ??
      Promise.resolve(new Response("Not Found", { status: 404 }))
    );
  },
} satisfies ExportedHandler;

// What `cf workers types` would generate; written out so type checks don't need a build first.
declare global {
  namespace Cloudflare {
    interface GlobalProps {
      mainModule: {
        Cursors: typeof Cursors;
        Levels: typeof Levels;
        Pointers: typeof Pointers;
        Snaps: typeof Snaps;
        Upgraded: typeof Upgraded;
      };
      durableNamespaces: "Cursors" | "Levels" | "Pointers" | "Snaps" | "Upgraded";
    }
  }
}
