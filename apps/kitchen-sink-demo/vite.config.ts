import { resolve } from "node:path";
import { cloudflare } from "@cloudflare/vite-plugin";
import agents from "agents/vite";
import tailwindcss from "@tailwindcss/vite";
import basicSsl from "@vitejs/plugin-basic-ssl";
import react from "@vitejs/plugin-react";
import { arrivalsAssets } from "@workspace/arrivals/vite";
import { defineConfig, lazyPlugins } from "vite-plus";
import type { Plugin } from "vite-plus";

/** `SHARE=1` opens a public trycloudflare.com tunnel at start. The tunnel serves its own https, so the self-signed cert is dropped. */
const share = process.env.SHARE === "1";

/** Where the site is deployed. Social sites want the card's image as a full URL. */
const SITE = "https://kitchen-sink-demo.patcon.workers.dev";

const absoluteSocialImage = (): Plugin => ({
  name: "absolute-social-image",
  apply: "build",
  transformIndexHtml: {
    order: "post",
    handler: (html) => html.replace('property="og:image" content="', `$&${SITE}`),
  },
});

export default defineConfig({
  plugins: lazyPlugins(() => [
    arrivalsAssets(),
    absoluteSocialImage(),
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
