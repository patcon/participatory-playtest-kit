import { featureRoom, routeRoom } from "@workspace/room/server";
import { imageCanvas } from "../../src/feature.ts";
import { defaultPicture } from "../../src/pictures.ts";
import { routePictures } from "../../src/server.ts";
import type { FetchSource } from "../../src/server.ts";

/** The image canvas's room alone, for the behaviour tests in ../server.test.ts. */
export class ImageCanvas extends featureRoom(imageCanvas) {}

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const MB = 1024 * 1024;

/** 11 MB of a PNG, a megabyte at a time, with no length given. */
function endless(): ReadableStream<Uint8Array> {
  let sent = 0;
  return new ReadableStream({
    pull(controller) {
      const chunk = new Uint8Array(MB);
      chunk.set(sent === 0 ? PNG : []);
      controller.enqueue(chunk);
      sent += 1;
      if (sent === 11) {
        controller.close();
      }
    },
  });
}

/** Sites that give no picture worth keeping, each in its own way. */
const BAD_SITES = new Map<string, () => Response | Promise<Response>>([
  ["https://refuses.test/a.png", () => new Response("No", { status: 403 })],
  ["https://down.test/a.png", () => Promise.reject(new Error("no route"))],
  [
    "https://svg.test/a.png",
    () =>
      new Response("<svg xmlns='http://www.w3.org/2000/svg'/>", {
        headers: { "Content-Type": "image/png" },
      }),
  ],
  ["https://large.test/a.png", () => new Response(endless())],
  [defaultPicture("quadrants")!.url, () => new Response("No", { status: 403 })],
]);

/** Stands in for the network: a PNG that's different every time, unless the site is a bad one. */
const fetchSource: FetchSource = async (url) =>
  BAD_SITES.get(url)?.() ??
  new Response(new Uint8Array([...PNG, ...crypto.getRandomValues(new Uint8Array(16))]), {
    headers: { "Content-Type": "text/plain" },
  });

export default {
  fetch(request, env, ctx): Promise<Response> {
    return (
      routePictures(request, env.PICTURES, fetchSource) ??
      routeRoom(request, imageCanvas, ctx.exports.ImageCanvas) ??
      Promise.resolve(new Response("Not Found", { status: 404 }))
    );
  },
} satisfies ExportedHandler<Cloudflare.Env>;

// What `cf workers types` would generate; written out so type checks don't need a build first.
declare global {
  namespace Cloudflare {
    interface Env {
      PICTURES: R2Bucket;
    }
    interface GlobalProps {
      mainModule: { ImageCanvas: typeof ImageCanvas };
      durableNamespaces: "ImageCanvas";
    }
  }
}
