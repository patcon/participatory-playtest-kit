import { featureRoom, routeRoom } from "@workspace/room/server";
import { valenceStatements } from "@workspace/valence-statements/feature";

/** One valence-statements room per session, named after the session uuid. */
export class ValenceStatements extends featureRoom(valenceStatements) {}

export default {
  fetch(request, _env, ctx): Promise<Response> {
    return (
      routeRoom(request, valenceStatements, ctx.exports.ValenceStatements) ??
      Promise.resolve(new Response("Not Found", { status: 404 }))
    );
  },
} satisfies ExportedHandler;
