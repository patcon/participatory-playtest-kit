import { defineConfig, exports } from "cf/config";
import * as entrypoint from "./index.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "room-test",
    compatibilityDate: "2026-12-07",
    compatibilityFlags: ["nodejs_compat"],
    entrypoint,
    exports: {
      Cursors: exports.durableObject({ storage: "sqlite" }),
      Levels: exports.durableObject({ storage: "sqlite" }),
      Pointers: exports.durableObject({ storage: "sqlite" }),
      Snaps: exports.durableObject({ storage: "sqlite" }),
      Upgraded: exports.durableObject({ storage: "sqlite" }),
    },
  },
});
