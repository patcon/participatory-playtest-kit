import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, lazyPlugins } from "vite-plus";
import { files } from "./server/files.ts";
import { phoneLink } from "./server/phoneLink.ts";

export default defineConfig({
  plugins: lazyPlugins(() => [react({ compiler: true }), tailwindcss(), files(), phoneLink()]),
  // Only this computer: a phone has a server of its own, in `server/phoneLink.ts`.
  server: {
    host: "127.0.0.1",
    port: 5200,
    strictPort: true,
    watch: { ignored: ["**/takes/**", "**/marks.json"] },
  },
});
