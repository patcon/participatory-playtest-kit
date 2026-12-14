import { resolve } from "node:path";
import { cloudflare } from "@cloudflare/vite-plugin";
import agents from "agents/vite";
import tailwindcss from "@tailwindcss/vite";
import basicSsl from "@vitejs/plugin-basic-ssl";
import react from "@vitejs/plugin-react";
import { arrivalsAssets } from "@workspace/arrivals/vite";
import { defineConfig, lazyPlugins } from "vite-plus";

export default defineConfig({
  plugins: lazyPlugins(() => [
    arrivalsAssets(),
    agents(),
    react(),
    tailwindcss(),
    cloudflare(),
    basicSsl(),
  ]),
  server: { host: true },
  resolve: {
    alias: {
      "@": resolve(import.meta.dirname, "./src"),
    },
  },
});
