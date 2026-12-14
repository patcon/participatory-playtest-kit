import { resolve } from "node:path";
import { cloudflare } from "@cloudflare/vite-plugin";
import agents from "agents/vite";
import tailwindcss from "@tailwindcss/vite";
import basicSsl from "@vitejs/plugin-basic-ssl";
import react from "@vitejs/plugin-react";
import { defineConfig, lazyPlugins } from "vite-plus";
import { buildSounds } from "../arrivals/buildSounds.ts";
import { jungleSounds } from "../arrivals/jungleSounds.ts";

export default defineConfig({
  plugins: lazyPlugins(() => [
    // The jungle's sounds are arrivals', served from its public folder: built here too, before a deploy.
    buildSounds([jungleSounds]),
    agents(),
    react(),
    tailwindcss(),
    cloudflare(),
    basicSsl(),
  ]),
  // The screens' files (the favicon, the jungle's sounds) are arrivals', so it serves them from there.
  publicDir: resolve(import.meta.dirname, "../arrivals/public"),
  server: { host: true },
  resolve: {
    alias: {
      "@": resolve(import.meta.dirname, "./src"),
    },
  },
});
