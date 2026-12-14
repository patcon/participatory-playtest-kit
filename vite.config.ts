import cloudflare from "@cloudflare/oxlint-config/vite-plus";
import { defineConfig } from "vite-plus";

/**
 * A feature and its app run without the demo: the demo shell and the `-demo` apps import it, never the
 * other way round. Matches `@workspace/demo-shell` and its subpaths, and any `-demo` package or folder.
 */
const NO_DEMO_IMPORTS = {
  group: [
    "@workspace/demo-shell",
    "@workspace/demo-shell/**",
    "*-demo",
    "*-demo/**",
    "**/*-demo",
    "**/*-demo/**",
  ],
  message:
    "A feature's app can't import the demo shell or a -demo app; the -demo app imports the feature instead.",
};

export default defineConfig({
  create: {
    templates: [
      {
        name: "cf-agent-app",
        description:
          "A room feature (from packages/features/counter) and its app (from apps/counter-app); --demo: also its demo (from apps/counter-demo)",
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
        files: [
          "apps/*/cloudflare.config.ts",
          "packages/*/tests/worker/cloudflare.config.ts",
          "packages/features/*/tests/worker/cloudflare.config.ts",
        ],
        rules: { "import/no-namespace": "off" },
      },
      {
        files: ["apps/arrivals/**", "apps/*-app/**", "apps/seat-map/**", "packages/features/**"],
        rules: { "no-restricted-imports": ["error", { patterns: [NO_DEMO_IMPORTS] }] },
      },
      {
        // Sims act like a phone: they may import their feature, the room's protocol and simulator, nothing else.
        files: ["apps/*/src/simulation/**", "packages/features/*/src/simulation/**"],
        rules: {
          "no-restricted-imports": [
            "error",
            {
              patterns: [
                // An override replaces the one above for its files, so this one repeats the demo rule.
                NO_DEMO_IMPORTS,
                {
                  group: [
                    "*",
                    "!@workspace/simulator",
                    "!@workspace/simulator/*",
                    "!@workspace/room",
                    "!./*",
                    "!../../shared/*.ts",
                    "!../feature.ts",
                  ],
                  message:
                    "src/simulation may only import its feature (../feature.ts, or an app's ../../shared/<feature>.ts), room (its protocol) and simulator.",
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
