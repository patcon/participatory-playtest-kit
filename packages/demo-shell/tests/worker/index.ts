import { DemoRoom, routeDemoRoom } from "../../src/room.ts";

export { DemoRoom };

export default {
  fetch(request, _env, ctx): Promise<Response> | Response {
    return (
      routeDemoRoom(request, ctx.exports.DemoRoom) ?? new Response("Not Found", { status: 404 })
    );
  },
} satisfies ExportedHandler;

// What `cf workers types` would generate; written out so type checks don't need a build first.
declare global {
  namespace Cloudflare {
    interface GlobalProps {
      mainModule: { DemoRoom: typeof DemoRoom };
      durableNamespaces: "DemoRoom";
    }
  }
}
