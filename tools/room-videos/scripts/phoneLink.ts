import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import type { IncomingMessage, Server, ServerResponse } from "node:http";
import { networkInterfaces } from "node:os";
import { resolve } from "node:path";
import type { ViteDevServer } from "vite-plus";
import { FromPhoneSchema, PHONE_EVENT } from "../src/takes/link.ts";

const PORT = 5198;
const PAGE = resolve(import.meta.dirname, "../src/takes/phone.html");
const MOST_BYTES = 256 * 1024;

/** This computer on the Wi-Fi, rather than on a VPN. */
function lanAddress(): string {
  const found = Object.entries(networkInterfaces())
    .filter(([name]) => /^(en|eth|wl)/.test(name))
    .flatMap(([, addresses]) => addresses ?? [])
    .find(({ family, internal }) => family === "IPv4" && !internal);
  if (!found) {
    throw new Error("This computer isn't on a network a phone could reach it by.");
  }
  return found.address;
}

async function bodyOf(request: IncomingMessage): Promise<string> {
  const parts: Array<Buffer> = [];
  let bytes = 0;
  for await (const part of request as AsyncIterable<Buffer>) {
    bytes += part.length;
    if (bytes > MOST_BYTES) {
      throw new Error("Too long");
    }
    parts.push(part);
  }
  return Buffer.concat(parts).toString();
}

/**
 * A phone as the thumb for `takes.html`. The dev server stays on this computer: this is one of its own,
 * on the network, that has the phone's page and nothing else, at an address only the QR code gives.
 */
export function phoneLink(vite: ViteDevServer) {
  const key = randomBytes(9).toString("base64url");
  const phones = new Set<ServerResponse>();
  let news = "";
  let server: Server | undefined;

  async function answer(request: IncomingMessage, response: ServerResponse) {
    const [, given, what] = (request.url ?? "").split("/");
    if (given !== key) {
      response.writeHead(404).end();
      return;
    }
    response.setHeader("Cache-Control", "no-store");
    switch (`${request.method} ${what}`) {
      case "GET ": {
        response.setHeader("Content-Type", "text/html; charset=utf-8");
        response.end(await readFile(PAGE));
        break;
      }
      case "GET phone.js": {
        const script = await vite.transformRequest("/src/takes/phone.ts");
        response.setHeader("Content-Type", "text/javascript; charset=utf-8");
        response.end(script?.code);
        break;
      }
      case "GET clock": {
        response.end(String(Date.now()));
        break;
      }
      case "GET news": {
        response.writeHead(200, { "Content-Type": "text/event-stream" });
        response.write(news);
        phones.add(response);
        response.on("close", () => phones.delete(response));
        break;
      }
      case "POST send": {
        // Checked, as anyone on the network could send anything.
        const sent = FromPhoneSchema.parse(JSON.parse(await bodyOf(request)));
        vite.ws.send(PHONE_EVENT, sent);
        response.end();
        break;
      }
      default: {
        response.writeHead(404).end();
      }
    }
  }

  function close() {
    server?.close();
    server?.closeAllConnections();
    server = undefined;
  }

  return {
    /** Opens it, if it isn't yet, and gives the address for a phone. */
    open: async (): Promise<string> => {
      const address = lanAddress();
      if (!server) {
        const opening = createServer((request, response) => {
          answer(request, response).catch(() => response.writeHead(400).end());
        });
        await new Promise<void>((done, fail) => {
          opening.once("error", fail).listen(PORT, address, done);
        });
        server = opening;
        vite.httpServer?.once("close", close);
      }
      return `http://${address}:${PORT}/${key}/`;
    },
    /** Has every phone show `shown`, as JSON, and any that come later. */
    tell: (shown: string) => {
      news = `data: ${shown.replaceAll("\n", " ")}\n\n`;
      for (const phone of phones) {
        phone.write(news);
      }
    },
  };
}
