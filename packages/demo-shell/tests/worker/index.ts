import { DemoRoom, routeDemoRoom } from "../../src/room.ts";
import { SleepProbe } from "./sleep-probe.ts";

export { DemoRoom, SleepProbe };

const PROBE = /^\/agents\/sleep-probe\/([^/]+)/;

export default {
  fetch(request, _env, ctx): Promise<Response> | Response {
    const probe = PROBE.exec(new URL(request.url).pathname)?.[1];
    if (probe !== undefined) {
      return ctx.exports.SleepProbe.getByName(probe).fetch(request);
    }
    return (
      routeDemoRoom(request, ctx.exports.DemoRoom) ?? new Response("Not Found", { status: 404 })
    );
  },
} satisfies ExportedHandler;

// What `cf workers types` would generate; written out so type checks don't need a build first.
declare global {
  namespace Cloudflare {
    interface GlobalProps {
      mainModule: { DemoRoom: typeof DemoRoom; SleepProbe: typeof SleepProbe };
      durableNamespaces: "DemoRoom" | "SleepProbe";
    }
  }
}
