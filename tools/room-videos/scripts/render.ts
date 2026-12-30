/**
 * Makes the videos with no window: serves the page, opens `/?film=<name>&render` in headless Chrome, and waits for
 * it to finish. It has its own server, port and cache, so a dev server can keep running. Chrome starts
 * with a new, empty profile, and is only sent to the page. `CHROME` says where Chrome is, if it isn't found.
 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createServer } from "vite-plus";
import type { Plugin } from "vite-plus";
import { STATUS_PATH, statusOf } from "../src/status.ts";

const ROOT = resolve(import.meta.dirname, "..");
const MAC_CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const CHROME = process.env.CHROME ?? (existsSync(MAC_CHROME) ? MAC_CHROME : "google-chrome");
/** With nothing from the page for this long, it's taken to be stuck. */
const STUCK_MS = 5 * 60_000;
const [film] = process.argv.slice(2);
/** Frames are only reported this often. */
const REPORT_MS = 10_000;

const say = (words: string) => process.stdout.write(`${words}\n`);

/** Resolves when the page says it's finished, and rejects if it fails or goes quiet. */
function follow() {
  const { promise, resolve: finish, reject } = Promise.withResolvers<void>();
  let reported = 0;
  let stuck: NodeJS.Timeout | undefined;
  const heard = (words: string) => {
    clearTimeout(stuck);
    stuck = setTimeout(() => reject(new Error(`Stuck after: ${words}`)), STUCK_MS);
    const state = statusOf(words);
    if (state !== "frame" || Date.now() - reported > REPORT_MS) {
      reported = Date.now();
      say(words);
    }
    if (state === "finished") {
      finish();
    } else if (state === "failed") {
      reject(new Error(words));
    }
  };
  heard("Opening the page");
  const finished = promise.finally(() => clearTimeout(stuck));
  // It's awaited later on, which may be after it fails.
  finished.catch(() => undefined);
  return { finished, heard, fail: reject };
}

const { finished, heard, fail } = follow();

const listener: Plugin = {
  name: "render-status",
  // Before the page's own server answers it.
  enforce: "pre",
  configureServer({ middlewares }) {
    middlewares.use(STATUS_PATH, (request, response) => {
      heard(decodeURIComponent(request.url?.split("?")[1] ?? ""));
      response.end();
    });
  },
};

const server = await createServer({
  root: ROOT,
  cacheDir: "node_modules/.vite-render",
  plugins: [listener],
  // An edit part way through would start the page again.
  server: { port: 0, strictPort: false, hmr: false, watch: null },
});
const profile = await mkdtemp(join(tmpdir(), "room-videos-"));
await server.listen();
// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- it listens on a port, not a pipe
const { port } = server.httpServer!.address() as AddressInfo;

const chrome = spawn(
  CHROME,
  [
    "--headless=new",
    `--user-data-dir=${profile}`,
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-background-networking",
    // Draws without a graphics card, where there's none, as on CI.
    "--enable-unsafe-swiftshader",
    `http://127.0.0.1:${port}/?film=${film}&render`,
  ],
  { stdio: ["ignore", "ignore", "pipe"] },
);
let complaints = "";
chrome.stderr.on("data", (data: Buffer) => {
  complaints = (complaints + data.toString()).slice(-4000);
});
const closed = new Promise<void>((done) => {
  chrome.once("error", (error) => {
    fail(new Error(`Couldn't start Chrome at ${CHROME}`, { cause: error }));
    done();
  });
  chrome.once("exit", (code) => {
    fail(new Error(`Chrome closed early (${code})`));
    done();
  });
});

try {
  await finished;
  say(`The videos are in ${resolve(ROOT, "out")}`);
} catch (error) {
  console.error(error);
  console.error(`Chrome's last words:\n${complaints}`);
  process.exitCode = 1;
} finally {
  chrome.kill();
  await closed;
  await server.close();
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
