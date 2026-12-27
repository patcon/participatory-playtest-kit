import { bindings, defineConfig, exports } from "cf/config";
import * as entrypoint from "./index.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "image-canvas-test",
    compatibilityDate: "2026-12-07",
    compatibilityFlags: ["nodejs_compat"],
    entrypoint,
    env: { PICTURES: bindings.r2() },
    exports: {
      ImageCanvas: exports.durableObject({ storage: "sqlite" }),
    },
  },
});
