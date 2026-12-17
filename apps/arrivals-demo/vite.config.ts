import { resolve } from "node:path";
import { cloudflare } from "@cloudflare/vite-plugin";
import agents from "agents/vite";
import tailwindcss from "@tailwindcss/vite";
import basicSsl from "@vitejs/plugin-basic-ssl";
import react from "@vitejs/plugin-react";
import { arrivalsAssets } from "@workspace/arrivals/vite";
import { defineConfig, lazyPlugins } from "vite-plus";

/** `SHARE=1` opens a public trycloudflare.com tunnel at start. The tunnel serves its own https, so the self-signed cert is dropped. */
const share = process.env.SHARE === "1";

export default defineConfig({
  plugins: lazyPlugins(() => [
    arrivalsAssets(),
    agents(),
    react({ compiler: true }),
    tailwindcss(),
    cloudflare({ tunnel: share }),
    ...(share ? [] : [basicSsl()]),
  ]),
  server: { host: true },
  resolve: {
    alias: {
      "@": resolve(import.meta.dirname, "./src"),
    },
  },
});
