import react from "@vitejs/plugin-react";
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
    plugins: [react({ compiler: true, exclude: [/\.d\.[cm]?ts$/, /node_modules/] })],
  },
});
