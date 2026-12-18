import { featureRoom, routeRoom } from "@workspace/room/server";
import { counter } from "../../src/feature.ts";

/** The counter's room alone, for the behaviour tests in ../server.test.ts. */
export class Counter extends featureRoom(counter) {}

export default {
  fetch(request, _env, ctx): Promise<Response> {
    return (
      routeRoom(request, counter, ctx.exports.Counter) ??
      Promise.resolve(new Response("Not Found", { status: 404 }))
    );
  },
} satisfies ExportedHandler;

// What `cf workers types` would generate; written out so type checks don't need a build first.
declare global {
  namespace Cloudflare {
    interface GlobalProps {
      mainModule: { Counter: typeof Counter };
      durableNamespaces: "Counter";
    }
  }
}
