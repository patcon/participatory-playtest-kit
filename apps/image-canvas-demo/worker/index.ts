import { DemoRoom, routeDemoRoom } from "@workspace/demo-shell/room";
import { featureRoom, routeRoom } from "@workspace/room/server";
import { imageCanvas } from "@workspace/image-canvas/feature";
import { routePictures } from "@workspace/image-canvas/server";

/** The image canvas's room, one per demo session, named after the session uuid. */
export class ImageCanvas extends featureRoom(imageCanvas) {}

export { DemoRoom };

export default {
  fetch(request, env, ctx): Promise<Response> {
    return (
      routePictures(request, env.PICTURES) ??
      routeRoom(request, imageCanvas, ctx.exports.ImageCanvas) ??
      routeDemoRoom(request, ctx.exports.DemoRoom) ??
      Promise.resolve(new Response("Not Found", { status: 404 }))
    );
  },
} satisfies ExportedHandler<Env>;
