import { bindings, defineConfig, exports } from "cf/config";
import * as entrypoint from "./worker/index.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "image-canvas-demo",
    compatibilityDate: "2026-12-07",
    compatibilityFlags: ["nodejs_compat"],
    entrypoint,
    observability: { enabled: true },
    assets: {
      notFoundHandling: "single-page-application",
      runWorkerFirst: ["/agents/*"],
    },
    env: { PICTURES: bindings.r2() },
    exports: {
      ImageCanvas: exports.durableObject({ storage: "sqlite" }),
      DemoRoom: exports.durableObject({ storage: "sqlite" }),
    },
  },
});
