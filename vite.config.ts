import cloudflare from "@cloudflare/oxlint-config/vite-plus";
import { defineConfig } from "vite-plus";

/**
 * A feature's app runs without the demo: the demo shell and the `-demo` apps import it, never the
 * other way round. Matches `demo-shell` and its subpaths, and any `-demo` package or folder.
 */
const NO_DEMO_IMPORTS = {
  group: ["demo-shell", "demo-shell/**", "*-demo", "*-demo/**", "**/*-demo", "**/*-demo/**"],
  message:
    "A feature's app can't import the demo shell or a -demo app; the -demo app imports the feature instead.",
};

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
        files: ["apps/arrivals/**", "apps/counter/**", "apps/seat-map/**"],
        rules: { "no-restricted-imports": ["error", { patterns: [NO_DEMO_IMPORTS] }] },
      },
      {
        // An app's sims act like a phone: they may import its shared/<feature>.ts, the room's protocol and simulator, nothing else.
        files: ["apps/*/src/simulation/**"],
        rules: {
          "no-restricted-imports": [
            "error",
            {
              patterns: [
                // An override replaces the one above for its files, so this one repeats the demo rule.
                NO_DEMO_IMPORTS,
                {
                  group: ["*", "!simulator", "!simulator/*", "!room", "!./*", "!../../shared/*.ts"],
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
