import cloudflare from "@cloudflare/oxlint-config/vite-plus";
import { defineConfig } from "vite-plus";

export default defineConfig({
  create: {
    templates: [
      {
        name: "cf-agent-app",
        description:
          "Cloudflare Agents SDK app (React + @workspace/ui), from apps/counter; --demo: from apps/counter-demo",
        template: "./tools/cf-agent-app",
      },
    ],
  },
  staged: {
    "*": "vp check --fix",
  },
  fmt: {},
  lint: {
    extends: [cloudflare],
    env: cloudflare.env,
    ignorePatterns: cloudflare.ignorePatterns,
    options: { typeCheck: true },
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    rules: {
      "no-console": ["error", { allow: ["error"] }],
      "typescript/no-non-null-assertion": "off",
      "vite-plus/prefer-vite-plus-imports": "error",
    },
    overrides: [
      {
        // shadcn CLI-generated components use `import * as React`; keep them editable via `shadcn add`.
        files: ["packages/ui/src/components/**"],
        rules: { "import/no-namespace": "off" },
      },
      {
        // cf/config infers types from the Worker's module namespace (`import * as entrypoint ... with { type: "cf-worker" }`).
        files: ["apps/*/cloudflare.config.ts", "packages/*/tests/worker/cloudflare.config.ts"],
        rules: { "import/no-namespace": "off" },
      },
      {
        // An app's sims act like a phone: they may import its shared/<feature>.ts, the room's protocol and simulator, nothing else.
        files: ["apps/*/src/simulation/**"],
        rules: {
          "no-restricted-imports": [
            "error",
            {
              patterns: [
                {
                  group: [
                    "*",
                    "!simulator",
                    "!simulator/*",
                    "!room",
                    "!./*",
                    "!../../shared/counter.ts",
                    "!../../shared/arrivals.ts",
                  ],
                  message:
                    "src/simulation may only import its app's ../../shared/<feature>.ts, room (its protocol) and simulator.",
                },
              ],
            },
          ],
        },
      },
    ],
  },
  run: {
    cache: true,
  },
});
