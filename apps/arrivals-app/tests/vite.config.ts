import { resolve } from "node:path";
import { defineConfig } from "vite-plus";

export default defineConfig({
  test: { dir: resolve(import.meta.dirname, "..") },
});
