import { DemoRoom, routeDemoRoom } from "@workspace/demo-shell/room";
import { featureRoom, routeRoom } from "@workspace/room/server";
import { valenceStatements } from "@workspace/valence-statements/feature";
import { stockedValenceStatements } from "@workspace/valence-statements/stocked";

/** The valence-statements room, one per demo session, named after the session uuid, its playlist stocked to start with. */
export class ValenceStatements extends featureRoom(stockedValenceStatements) {}

export { DemoRoom };

export default {
  fetch(request, _env, ctx): Promise<Response> {
    return (
      routeRoom(request, valenceStatements, ctx.exports.ValenceStatements) ??
      routeDemoRoom(request, ctx.exports.DemoRoom) ??
      Promise.resolve(new Response("Not Found", { status: 404 }))
    );
  },
} satisfies ExportedHandler;
