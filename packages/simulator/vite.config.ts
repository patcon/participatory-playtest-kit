import { defineConfig } from "vite-plus";

export default defineConfig({
  pack: {
    entry: { index: "src/index.ts", react: "src/react.ts" },
    deps: { resolveDepSubpath: true },
    dts: { generator: "tsrs" },
    exports: true,
  },
});
