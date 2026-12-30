import { bindings, defineConfig, exports } from "cf/config";
import * as entrypoint from "./worker/index.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "kitchen-sink-demo",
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
      Counter: exports.durableObject({ storage: "sqlite" }),
      Arrivals: exports.durableObject({ storage: "sqlite" }),
      SeatMap: exports.durableObject({ storage: "sqlite" }),
      Matchmaking: exports.durableObject({ storage: "sqlite" }),
      Valence: exports.durableObject({ storage: "sqlite" }),
      ValenceStatements: exports.durableObject({ storage: "sqlite" }),
      ValenceCanvas: exports.durableObject({ storage: "sqlite" }),
      ValenceWatchParty: exports.durableObject({ storage: "sqlite" }),
      ImageCanvas: exports.durableObject({ storage: "sqlite" }),
      TldrawRoom: exports.durableObject({ storage: "sqlite" }),
      DemoRoom: exports.durableObject({ storage: "sqlite" }),
    },
  },
});
