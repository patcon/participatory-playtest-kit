import { featureRoom, routeRoom } from "@workspace/room/server";
import { valenceStatements } from "../../src/feature.ts";

/** The valence-statements room alone, for the behaviour tests in ../server.test.ts. */
export class ValenceStatements extends featureRoom(valenceStatements) {}

export default {
  fetch(request, _env, ctx): Promise<Response> {
    return (
      routeRoom(request, valenceStatements, ctx.exports.ValenceStatements) ??
      Promise.resolve(new Response("Not Found", { status: 404 }))
    );
  },
} satisfies ExportedHandler;

// What `cf workers types` would generate; written out so type checks don't need a build first.
declare global {
  namespace Cloudflare {
    interface GlobalProps {
      mainModule: { ValenceStatements: typeof ValenceStatements };
      durableNamespaces: "ValenceStatements";
    }
  }
}
