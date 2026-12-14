import { defineConfig, exports } from "cf/config";
import * as entrypoint from "./index.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "seat-map-test",
    compatibilityDate: "2026-12-07",
    compatibilityFlags: ["nodejs_compat"],
    entrypoint,
    exports: {
      SeatMap: exports.durableObject({ storage: "sqlite" }),
    },
  },
});
