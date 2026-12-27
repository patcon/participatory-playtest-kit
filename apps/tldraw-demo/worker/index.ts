import { DemoRoom, routeDemoRoom } from "@workspace/demo-shell/room";
import { routeRoom } from "@workspace/room/server";
import { tldraw } from "@workspace/tldraw/feature";
import { TldrawRoom } from "@workspace/tldraw/server";

/** One canvas per session, named after the session uuid. */
export { DemoRoom, TldrawRoom };

export default {
  fetch(request, _env, ctx): Promise<Response> {
    return (
      routeRoom(request, tldraw, ctx.exports.TldrawRoom) ??
      routeDemoRoom(request, ctx.exports.DemoRoom) ??
      Promise.resolve(new Response("Not Found", { status: 404 }))
    );
  },
} satisfies ExportedHandler;
