import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import type { IncomingMessage } from "node:http";
import { resolve } from "node:path";
import { text } from "node:stream/consumers";
import type { Plugin } from "vite-plus";
import { MarksSchema, TakeSchema } from "../src/take.ts";

const ROOT = resolve(import.meta.dirname, "..");
const TAKES = resolve(ROOT, "takes");
const MARKS = resolve(ROOT, "marks.json");
const TAKE = /^\/api\/takes\/(\d+)$/;

async function readTakes() {
  await mkdir(TAKES, { recursive: true });
  const names = (await readdir(TAKES)).filter((name) => name.endsWith(".json")).toSorted();
  return Promise.all(
    names.map(async (name) =>
      TakeSchema.parse(JSON.parse(await readFile(resolve(TAKES, name), "utf8"))),
    ),
  );
}

/** One touch a line, so that a take reads well as text. */
function written(json: string): string {
  const { touches, ...rest } = TakeSchema.parse(JSON.parse(json));
  const lines = touches.map((touch) => `    ${JSON.stringify(touch)}`).join(",\n");
  return `${JSON.stringify(rest, null, 2).slice(0, -2)},\n  "touches": [\n${lines}\n  ]\n}\n`;
}

/** Does what a request asks of the files, and gives what to answer, or undefined if it's not for them. */
async function answer(request: IncomingMessage): Promise<string | undefined> {
  const { method, url = "" } = request;
  if (method === "GET" && url === "/api/takes") {
    return JSON.stringify(await readTakes());
  }
  if (method === "GET" && url === "/api/marks") {
    return readFile(MARKS, "utf8");
  }
  if (method === "PUT" && url === "/api/marks") {
    const marks = MarksSchema.parse(JSON.parse(await text(request)));
    await writeFile(MARKS, `${JSON.stringify(marks, null, 2)}\n`);
    return "";
  }
  const key = TAKE.exec(url)?.[1];
  if (key && method === "PUT") {
    await mkdir(TAKES, { recursive: true });
    await writeFile(resolve(TAKES, `${key}.json`), written(await text(request)));
    return "";
  }
  if (key && method === "DELETE") {
    await rm(resolve(TAKES, `${key}.json`), { force: true });
    return "";
  }
  return undefined;
}

/** Keeps takes in `takes/`, a file each, and the marks in `marks.json`. */
export const files = (): Plugin => ({
  name: "motion-takes-files",
  configureServer({ middlewares }) {
    middlewares.use((request, response, next) => {
      // Another site's page can send requests here too.
      const from = request.headers["sec-fetch-site"];
      if (request.url?.startsWith("/api/") && from !== undefined && from !== "same-origin") {
        response.writeHead(403).end();
        return;
      }
      answer(request).then(
        (body) => (body === undefined ? next() : response.end(body)),
        (error: unknown) => response.writeHead(400).end(String(error)),
      );
    });
  },
});
