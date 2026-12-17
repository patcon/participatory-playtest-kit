import { defineConfig } from "vite-plus";

export default defineConfig({
  pack: {
    entry: {
      index: "src/index.ts",
      server: "src/server.ts",
      client: "src/client.ts",
      react: "src/react.ts",
      sims: "src/sims.ts",
    },
    deps: { resolveDepSubpath: true },
    dts: { generator: "tsrs" },
    exports: true,
  },
});
