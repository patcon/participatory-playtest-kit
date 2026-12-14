// Tests run without the app's Vite plugins: `vp test -r tests`.
import { resolve } from "node:path";
import { defineConfig } from "vite-plus";

export default defineConfig({
  // The Worker's tests live here; the UI's sit beside their code in ../src.
  test: { dir: resolve(import.meta.dirname, "..") },
});
