import { defineConfig, exports } from "cf/config";
import * as entrypoint from "./index.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "demo-shell-test",
    compatibilityDate: "2026-12-07",
    compatibilityFlags: ["nodejs_compat"],
    entrypoint,
    exports: {
      DemoRoom: exports.durableObject({ storage: "sqlite" }),
      SleepProbe: exports.durableObject({ storage: "sqlite" }),
    },
  },
});
