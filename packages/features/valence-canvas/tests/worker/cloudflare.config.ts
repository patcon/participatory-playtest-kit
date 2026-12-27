import { defineConfig, exports } from "cf/config";
import * as entrypoint from "./index.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "valence-canvas-test",
    compatibilityDate: "2026-12-07",
    compatibilityFlags: ["nodejs_compat"],
    entrypoint,
    exports: {
      ValenceCanvas: exports.durableObject({ storage: "sqlite" }),
    },
  },
});
