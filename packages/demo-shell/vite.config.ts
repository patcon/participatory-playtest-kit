import react from "@vitejs/plugin-react";
import { defineConfig } from "vite-plus";

export default defineConfig({
  pack: {
    entry: {
      index: "src/index.ts",
      protocol: "src/protocol.ts",
      room: "src/room.ts",
      client: "src/client.ts",
      react: "src/react/index.tsx",
    },
    deps: {
      // tsdown <0.23 compatibility: resolve external dependency subpaths.
      // Remove to preserve subpath imports as written (the new default).
      // https://tsdown.dev/options/dependencies#deps-resolvedepsubpath
      resolveDepSubpath: true,
    },
    dts: {
      generator: "tsrs",
    },
    exports: true,
    plugins: [react({ compiler: true, exclude: [/\.d\.[cm]?ts$/, /node_modules/] })],
  },
});
