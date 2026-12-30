import cloudflare from "@cloudflare/oxlint-config/vite-plus";
import { defineConfig } from "vite-plus";

/**
 * A feature and its app run without the demo: the demo shell and the kitchen sink import it, never the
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
    "A feature or its app can't import the demo shell or the kitchen sink; those import the feature instead.",
};

/** A rule at "error" with its options, as the pair its type wants. */
const deny = <T>(options: T): ["error", T] => ["error", options];

/** What a feature's sims may import: they act like a phone. An override replaces the one before, so each repeats the demo rule. */
const onlySimImports = (extra: Array<string> = []) => ({
  "no-restricted-imports": deny({
    patterns: [
      NO_DEMO_IMPORTS,
      {
        group: [
          "*",
          "!@workspace/simulator",
          "!@workspace/simulator/*",
          "!@workspace/room",
          "!@workspace/room/sims",
          "!./*",
          "!../../shared/*.ts",
          "!../feature.ts",
          ...extra,
        ],
        message:
          "src/simulation may only import its feature (../feature.ts, or an app's ../../shared/<feature>.ts), room (its protocol, and its sims) and simulator.",
      },
    ],
  }),
});

/**
 * Effects live only in a `hooks/effects/` folder (`src/hooks/effects/`, or `src/react/hooks/effects/` in
 * demo-shell, whose React code has its own tsconfig), each wrapped in a named hook. Everywhere else,
 * derive state during render or do the work in an event handler.
 */
const EFFECT_HOOKS = ["useEffect", "useLayoutEffect", "useInsertionEffect"];
const EFFECTS_DIR = "**/hooks/effects/**";
const EFFECTS_MESSAGE = `Effects are only allowed in ${EFFECTS_DIR}. Wrap the effect in a named hook there.`;
const NO_EFFECT_IMPORTS = { name: "react", importNames: EFFECT_HOOKS, message: EFFECTS_MESSAGE };

/**
 * React Compiler memoizes components and hooks, and `vp run react-compiler` fails when it skips one, so
 * hand-written memoizing is left to `hooks/effects/` and the shadcn components.
 */
const MEMO_HOOKS = ["useMemo", "useCallback", "memo"];
const MEMO_MESSAGE = `React Compiler memoizes this. If an effect needs a value held still, do it in ${EFFECTS_DIR}.`;
const NO_MEMO_IMPORTS = { name: "react", importNames: MEMO_HOOKS, message: MEMO_MESSAGE };
const restrictedReactProperties = (hooks: Array<string>, message: string) =>
  hooks.map((property) => ({ object: "React", property, message }));

export default defineConfig({
  create: {
    templates: [
      {
        name: "cf-agent-app",
        description:
          "A room feature (from packages/features/counter) and its app (from apps/counter-app); --demo: also its demo in the kitchen sink",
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
    // TLA-ts models: written for the model checker, not held to these rules.
    ignorePatterns: [...cloudflare.ignorePatterns, "docs/research/tla/**"],
    options: { typeCheck: true },
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    rules: {
      "no-console": ["error", { allow: ["error"] }],
      "typescript/no-non-null-assertion": "off",
      "vite-plus/prefer-vite-plus-imports": "error",
      "no-inline-comments": "error",
      "react/void-use-memo": "error",
      "no-restricted-imports": ["error", { paths: [NO_EFFECT_IMPORTS, NO_MEMO_IMPORTS] }],
      "no-restricted-properties": [
        "error",
        ...restrictedReactProperties(EFFECT_HOOKS, EFFECTS_MESSAGE),
        ...restrictedReactProperties(MEMO_HOOKS, MEMO_MESSAGE),
      ],
    },
    overrides: [
      {
        // `shadcn add` writes here (components.json's `ui` alias), with `import * as React`; keep them editable by it.
        // A namespace import trips the effects import rule, so `React.useEffect` is caught by the properties rule.
        // Their memoizing stays as shadcn wrote it.
        files: ["packages/ui/src/components/shadcn/**"],
        rules: {
          "import/no-namespace": "off",
          "no-restricted-imports": "off",
          "no-restricted-properties": [
            "error",
            ...restrictedReactProperties(EFFECT_HOOKS, EFFECTS_MESSAGE),
          ],
        },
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
        files: ["apps/*-app/**", "packages/features/**"],
        rules: {
          "no-restricted-imports": [
            "error",
            // An override replaces the base rule for its files, so this one repeats the effects rule.
            { paths: [NO_EFFECT_IMPORTS, NO_MEMO_IMPORTS], patterns: [NO_DEMO_IMPORTS] },
          ],
        },
      },
      {
        // Sims act like a phone: they may import their feature, the room's protocol and sims, and simulator, nothing else.
        files: ["apps/*/src/simulation/**", "packages/features/*/src/simulation/**"],
        rules: onlySimImports(),
      },
      {
        // Their participants are valence's phones, so their sims are built from valence's.
        files: [
          "packages/features/valence-canvas/src/simulation/**",
          "packages/features/valence-statements/src/simulation/**",
        ],
        rules: onlySimImports(["!@workspace/valence/simulation"]),
      },
      {
        // Its phones touch the valence canvas's own canvas, so its sims are that canvas's.
        files: ["packages/features/valence-watch-party/src/simulation/**"],
        rules: onlySimImports(["!@workspace/valence-canvas/simulation"]),
      },
      {
        // Its canvas isn't a `room` feature, so its sims join through their own client.
        files: ["packages/features/tldraw/src/simulation/**"],
        rules: onlySimImports(["!../headless.ts"]),
      },
      {
        // Grouping is pure computation the room runs: it may import clustering and its own files, nothing else.
        files: ["packages/features/valence/src/groups/**"],
        rules: {
          "no-restricted-imports": [
            "error",
            {
              patterns: [
                NO_DEMO_IMPORTS,
                {
                  group: ["*", "!@workspace/clustering", "!./*"],
                  message: "src/groups may only import @workspace/clustering and its own files.",
                },
              ],
            },
          ],
        },
      },
      {
        files: [EFFECTS_DIR],
        rules: { "no-restricted-imports": "off", "no-restricted-properties": "off" },
      },
      {
        // Effects in a feature or its app still can't reach the demo.
        files: ["apps/*-app/src/hooks/effects/**", "packages/features/*/src/hooks/effects/**"],
        rules: { "no-restricted-imports": ["error", { patterns: [NO_DEMO_IMPORTS] }] },
      },
    ],
  },
  run: {
    cache: true,
  },
});
