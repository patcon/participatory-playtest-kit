import { defineConfig, exports } from "cf/config";
import * as entrypoint from "./worker/index.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "valence-canvas-demo",
    compatibilityDate: "2026-12-07",
    compatibilityFlags: ["nodejs_compat"],
    entrypoint,
    observability: { enabled: true },
    assets: {
      notFoundHandling: "single-page-application",
      runWorkerFirst: ["/agents/*"],
    },
    exports: {
      ValenceCanvas: exports.durableObject({ storage: "sqlite" }),
      DemoRoom: exports.durableObject({ storage: "sqlite" }),
    },
  },
});
