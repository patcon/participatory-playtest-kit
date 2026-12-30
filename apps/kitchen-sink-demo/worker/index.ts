import { DemoRoom, routeDemoRoom } from "@workspace/demo-shell/room";
import { featureRoom, routeRoom } from "@workspace/room/server";
import { arrivals } from "@workspace/arrivals/feature";
import { counter } from "@workspace/counter/feature";
import { imageCanvas } from "@workspace/image-canvas/feature";
import { routePictures } from "@workspace/image-canvas/server";
import { matchmaking } from "@workspace/matchmaking/feature";
import { seatMap } from "@workspace/seat-map/feature";
import { tldraw } from "@workspace/tldraw/feature";
import { TldrawRoom } from "@workspace/tldraw/server";
import { valenceCanvas } from "@workspace/valence-canvas/feature";
import { valence } from "@workspace/valence/feature";
import { valenceStatements } from "@workspace/valence-statements/feature";
import { stockedValenceStatements } from "@workspace/valence-statements/stocked";
import { valenceWatchParty } from "@workspace/valence-watch-party/feature";

/** Each feature's room, one per demo session of that feature, named after the session uuid. */
export class Counter extends featureRoom(counter) {}
export class Arrivals extends featureRoom(arrivals) {}
export class SeatMap extends featureRoom(seatMap) {}
export class Matchmaking extends featureRoom(matchmaking) {}
export class Valence extends featureRoom(valence) {}
export class ValenceStatements extends featureRoom(stockedValenceStatements) {}
export class ValenceCanvas extends featureRoom(valenceCanvas) {}
export class ValenceWatchParty extends featureRoom(valenceWatchParty) {}
export class ImageCanvas extends featureRoom(imageCanvas) {}

export { DemoRoom, TldrawRoom };

export default {
  fetch(request, env, ctx): Promise<Response> {
    // Each is null unless the path is its own, so at most one has begun.
    const answers = [
      routeRoom(request, counter, ctx.exports.Counter),
      routeRoom(request, arrivals, ctx.exports.Arrivals),
      routeRoom(request, seatMap, ctx.exports.SeatMap),
      routeRoom(request, matchmaking, ctx.exports.Matchmaking),
      routeRoom(request, valence, ctx.exports.Valence),
      routeRoom(request, valenceStatements, ctx.exports.ValenceStatements),
      routeRoom(request, valenceCanvas, ctx.exports.ValenceCanvas),
      routeRoom(request, valenceWatchParty, ctx.exports.ValenceWatchParty),
      // Its pictures' paths are under its room's.
      routePictures(request, env.PICTURES) ??
        routeRoom(request, imageCanvas, ctx.exports.ImageCanvas),
      routeRoom(request, tldraw, ctx.exports.TldrawRoom),
      routeDemoRoom(request, ctx.exports.DemoRoom),
    ];
    return (
      answers.find((answer) => answer !== null) ??
      Promise.resolve(new Response("Not Found", { status: 404 }))
    );
  },
} satisfies ExportedHandler<Env>;
