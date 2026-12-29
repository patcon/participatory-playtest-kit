import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { createTemplate } from "bingo";
import { z } from "zod";

import pkgJson from "../package.json" with { type: "json" };

/**
 * The generator copies these packages: the counter feature and its app. So each template is always a
 * real package that is linted, type-checked and built with the rest of the workspace.
 */
export type SourceApp = "counter" | "counter-app";

export const SOURCE_APPS: ReadonlyArray<SourceApp> = ["counter", "counter-app"];

/** Each source's folder, from the repo root. The generated ones go in the same place, renamed. */
export const SOURCE_DIRS: Record<SourceApp, (name: string) => string> = {
  counter: (name) => `packages/features/${name}`,
  "counter-app": (name) => `apps/${name}-app`,
};

export function sourceDir(app: SourceApp): string {
  return fileURLToPath(new URL(`../../../${SOURCE_DIRS[app]("counter")}/`, import.meta.url));
}

/** Generated, local or installed output that must not be copied. */
const SKIP = new Set(["node_modules", ".cloudflare", ".wrangler", "dist"]);

/** A directory of text files, as Bingo writes them. */
export interface FileTree {
  [name: string]: string | FileTree;
}

type Rename = { file: string; from: string; to: (name: string) => string };

type Source = {
  /** Where the package's own name appears. Each `from` must match at least once. */
  renames: Array<Rename>;
  /**
   * The name appears nowhere else, so any copy of it left after renaming is drift.
   * "counter" also names the Counter agent, so it cannot be checked this way.
   */
  checkLeftovers: boolean;
  /** Where to start replacing the starter counter, if the source has any of its own. */
  starterFiles?: string;
};

/** Where each feature's demo manifest lives, one entry per feature. */
export const DEMOS_DIR = "packages/demos";

/**
 * With `--demo`, the demo's manifest: `packages/demos/src/counter.tsx` copied as `<name>.tsx`, and
 * `packages/demos/package.json` with its entry and its dependency on the feature added.
 */
export function demosTree(name: string): FileTree {
  const manifest = "src/counter.tsx";
  const read = readerOf(DEMOS_DIR);
  const renamed = replaced(read(manifest), `${DEMOS_DIR}/${manifest}`, [
    ['from "@workspace/counter/', `from "@workspace/${name}/`],
    ['name: "Counter"', `name: ${JSON.stringify(titleOf(name))}`],
  ]);
  const pkg = withFeature(read("package.json"), name);
  return {
    "package.json": json({
      ...pkg,
      exports: sortedKeys({ ...pkg.exports, [`./${name}`]: `./src/${name}.tsx` }),
    }),
    src: { [`${name}.tsx`]: renamed },
  };
}

/** The app that shows every feature's demo. */
export const KITCHEN_SINK_DIR = "apps/kitchen-sink-demo";

/**
 * With `--demo`, the kitchen sink's files with the feature added beside the counter: its room class and
 * route, its Durable Object, its styles, and its demo with a card, which borrows the counter's drawing.
 */
export function kitchenSinkTree(name: string): FileTree {
  const agent = titleOf(name).replaceAll(" ", "");
  const feature = `${agent.charAt(0).toLowerCase()}${agent.slice(1)}`;
  const read = readerOf(KITCHEN_SINK_DIR);
  const importFeature = `import { counter } from "@workspace/counter/feature";\n`;
  const importRenamed = `import { counter as ${feature} } from "@workspace/${name}/feature";\n`;
  /** `file`, with each `added` straight after its `anchor`. */
  const adding = (file: string, additions: Array<[anchor: string, added: string]>) =>
    replaced(
      read(file),
      `${KITCHEN_SINK_DIR}/${file}`,
      additions.map(([anchor, added]) => [anchor, `${anchor}${added}`]),
    );
  const importDemo = `import { demo as counterDemo } from "@workspace/demos/counter";\n`;
  const importStyles = `@import "@workspace/counter/styles.css";\n`;
  const lastDemo = "      Drawing: TldrawDrawing,\n    },\n  ],\n";
  return {
    "package.json": json(withFeature(read("package.json"), name)),
    "cloudflare.config.ts": adding("cloudflare.config.ts", [
      [
        `      Counter: exports.durableObject({ storage: "sqlite" }),\n`,
        `      ${agent}: exports.durableObject({ storage: "sqlite" }),\n`,
      ],
    ]),
    src: {
      "index.css": adding("src/index.css", [
        [importStyles, `@import "@workspace/${name}/styles.css";\n`],
      ]),
      "main.tsx": adding("src/main.tsx", [
        [importFeature, importRenamed],
        [importDemo, `import { demo as ${feature}Demo } from "@workspace/demos/${name}";\n`],
        [
          lastDemo,
          `  [
    ${feature}.name,
    {
      manifest: ${feature}Demo,
      description: "What people do, and what comes of it.",
      Drawing: CounterDrawing,
    },
  ],
`,
        ],
      ]),
    },
    worker: {
      "index.ts": adding("worker/index.ts", [
        [importFeature, importRenamed],
        [
          "export class Counter extends featureRoom(counter) {}\n",
          `export class ${agent} extends featureRoom(${feature}) {}\n`,
        ],
        [
          "      routeRoom(request, counter, ctx.exports.Counter),\n",
          `      routeRoom(request, ${feature}, ctx.exports.${agent}),\n`,
        ],
      ]),
    },
  };
}

/** Reads the text of files in `dir`, a folder from the repo root. */
function readerOf(dir: string): (file: string) => string {
  const root = fileURLToPath(new URL(`../../../${dir}/`, import.meta.url));
  return (file) => fs.readFileSync(path.join(root, file), "utf8");
}

/** `text`, from the file at `at`, with each `from` made `to`; one that isn't there is drift. */
function replaced(text: string, at: string, changes: Array<[from: string, to: string]>): string {
  let changed = text;
  for (const [from, to] of changes) {
    if (!changed.includes(from)) {
      throw new Error(`Template drift: expected ${JSON.stringify(from)} in ${at}`);
    }
    changed = changed.replaceAll(from, () => to);
  }
  return changed;
}

/** What a package.json that a demo is added to must have; its other fields are kept as they are. */
const PackageSchema = z.looseObject({
  exports: z.record(z.string(), z.string()).optional(),
  dependencies: z.record(z.string(), z.string()),
});

/** A package.json's fields, depending on the feature `name` too. */
function withFeature(text: string, name: string) {
  // Checked, not parsed: parsing would put the fields the schema names first.
  const pkg = z
    .custom<z.infer<typeof PackageSchema>>((value) => PackageSchema.safeParse(value).success)
    .parse(JSON.parse(text));
  return {
    ...pkg,
    dependencies: sortedKeys({ ...pkg.dependencies, [`@workspace/${name}`]: "workspace:*" }),
  };
}

function json(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

/** `my-app` as a demo's shown name, `My App`. */
function titleOf(name: string): string {
  return name
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function sortedKeys(record: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(record).toSorted(([a], [b]) => a.localeCompare(b)));
}

/**
 * A change to a source's name occurrences fails the generator instead of leaving its name behind.
 * `name` is the feature's; its app is `<name>-app`, and imports from `<name>`.
 */
const SOURCES: Record<SourceApp, Source> = {
  counter: {
    renames: [
      {
        file: "package.json",
        from: '"name": "@workspace/counter"',
        to: (name) => `"name": "@workspace/${name}"`,
      },
      {
        file: "tests/worker/package.json",
        from: '"name": "counter-test-worker"',
        to: (name) => `"name": "${name}-test-worker"`,
      },
      {
        file: "tests/worker/cloudflare.config.ts",
        from: 'name: "counter-test"',
        to: (name) => `name: "${name}-test"`,
      },
      // Its room's path segment: with the counter's own, the two would answer to one path in the kitchen sink.
      { file: "src/feature.ts", from: 'name: "counter"', to: (name) => `name: "${name}"` },
      {
        file: "src/simulation/index.ts",
        from: 'crowdsByKey(\n  "counter"',
        to: (name) => `crowdsByKey(\n  "${name}"`,
      },
      { file: "src/screens.tsx", from: "`counter.front-qr.", to: (name) => `\`${name}.front-qr.` },
      { file: "README.md", from: "# counter\n", to: (name) => `# ${name}\n` },
      {
        file: "README.md",
        from: "vp run @workspace/counter#",
        to: (name) => `vp run @workspace/${name}#`,
      },
      {
        file: "README.md",
        from: "`@workspace/counter/",
        to: (name) => `\`@workspace/${name}/`,
      },
      { file: "README.md", from: "apps/counter-", to: (name) => `apps/${name}-` },
    ],
    checkLeftovers: false,
    starterFiles: "src/feature.ts (the feature), src/screens.tsx (its screens) and src/simulation",
  },
  "counter-app": {
    renames: [
      {
        file: "package.json",
        from: '"name": "counter-app"',
        to: (name) => `"name": "${name}-app"`,
      },
      {
        file: "cloudflare.config.ts",
        from: 'name: "counter-app"',
        to: (name) => `name: "${name}-app"`,
      },
      { file: "README.md", from: "# counter-app\n", to: (name) => `# ${name}-app\n` },
      { file: "README.md", from: "vp run counter-app#", to: (name) => `vp run ${name}-app#` },
      { file: "README.md", from: "`counter`", to: (name) => `\`${name}\`` },
      {
        file: "README.md",
        from: "`@workspace/counter/",
        to: (name) => `\`@workspace/${name}/`,
      },
      { file: "README.md", from: "/agents/counter/", to: (name) => `/agents/${name}/` },
      {
        file: "package.json",
        from: '"@workspace/counter": "workspace:*"',
        to: (name) => `"@workspace/${name}": "workspace:*"`,
      },
      {
        file: "src/index.css",
        from: '"@workspace/counter/styles.css"',
        to: (name) => `"@workspace/${name}/styles.css"`,
      },
      ...["README.md", "tests/server.test.ts"].map((file): Rename => ({
        file,
        from: "packages/features/counter",
        to: (name) => `packages/features/${name}`,
      })),
      ...["src/main.tsx", "worker/index.ts", "tests/server.test.ts"].map((file): Rename => ({
        file,
        from: 'from "@workspace/counter/',
        to: (name) => `from "@workspace/${name}/`,
      })),
    ],
    checkLeftovers: true,
    starterFiles: "src/main.tsx (which screen renders each page)",
  },
};

export function readTree(dir: string): FileTree {
  const files: FileTree = {};
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(entry.name) || entry.name.startsWith(".dev.vars")) {
      continue;
    }
    const full = path.join(dir, entry.name);
    files[entry.name] = entry.isDirectory() ? readTree(full) : fs.readFileSync(full, "utf8");
  }
  return files;
}

/** Paths of the files whose text contains `needle`. */
function filesContaining(files: FileTree, needle: string, prefix = ""): Array<string> {
  return Object.entries(files).flatMap(([name, content]) => {
    if (typeof content !== "string") {
      return filesContaining(content, needle, `${prefix}${name}/`);
    }
    return content.includes(needle) ? [prefix + name] : [];
  });
}

export function applyRenames(files: FileTree, app: SourceApp, name: string): void {
  const { renames, checkLeftovers } = SOURCES[app];
  for (const { file, from, to } of renames) {
    const segments = file.split("/");
    const base = segments.pop()!;
    let dir: FileTree | string | undefined = files;
    for (const segment of segments) {
      dir = typeof dir === "object" ? dir[segment] : undefined;
    }
    const content = typeof dir === "object" ? dir[base] : undefined;
    if (typeof dir !== "object" || typeof content !== "string" || !content.includes(from)) {
      throw new Error(
        `Template drift: expected ${JSON.stringify(from)} in ${SOURCE_DIRS[app]("counter")}/${file}`,
      );
    }
    dir[base] = content.replaceAll(from, to(name));
  }
  const leftovers = checkLeftovers ? filesContaining(files, app) : [];
  if (leftovers.length > 0) {
    throw new Error(
      `Template drift: ${JSON.stringify(app)} left in ${SOURCE_DIRS[app]("counter")}/${leftovers.join(", ")}; add it to SOURCES`,
    );
  }
}

export default createTemplate({
  about: {
    name: pkgJson.name,
    description: pkgJson.description,
  },

  options: {
    name: z
      .string()
      .regex(/^[a-z][a-z0-9-]*$/, "Use lowercase letters, digits and dashes")
      .describe("Feature name: packages/features/<name>, and its app <name>-app"),
    demo: z
      .boolean()
      .optional()
      .describe(
        "Also show the feature in the demo shell: its manifest in packages/demos, at /<name> in the kitchen sink",
      ),
  },

  produce({ options }) {
    const { name, demo = false } = options;
    const app = demo ? "kitchen-sink-demo" : `${name}-app`;
    return {
      // Bingo writes from the repo root: the feature in packages/features, its app in apps.
      files: generatedTree(name, demo),
      suggestions: [
        `Run \`vp run -t ${name}-app#build\`${demo ? ` and \`vp run -t ${app}#build\`` : ""} before your first commit: it writes .cloudflare/types, which the pre-commit type check reads.`,
        `Run \`vp run ${app}#dev\` to start it locally${demo ? `, at /${name}` : ""}.`,
        `Replace the starter counter in ${starterFiles(name, demo).join("; in ")}.`,
        demo
          ? `Test its room in ${KITCHEN_SINK_DIR}/tests/server.test.ts, as the others are.`
          : `Deploy with \`vp run ${app}#deploy\` (needs \`cf\` login).`,
      ],
    };
  },
});

/** Where to start replacing the starter counter, folder by folder. */
function starterFiles(name: string, demo: boolean): Array<string> {
  const files = SOURCE_APPS.flatMap((source) => {
    const starter = SOURCES[source].starterFiles;
    return starter === undefined ? [] : [`${SOURCE_DIRS[source](name)}: ${starter}`];
  });
  return demo
    ? [
        ...files,
        `${DEMOS_DIR}: src/${name}.tsx (which screen plays each role, and the tool panes)`,
        `${KITCHEN_SINK_DIR}: src/main.tsx (its card's description and drawing)`,
      ]
    : files;
}

/** One source, copied and renamed for `name`. */
export function renamedTree(app: SourceApp, name: string): FileTree {
  const files = readTree(sourceDir(app));
  applyRenames(files, app, name);
  return files;
}

/** What a run writes, from the repo root: each source's renamed copy, and with `demo`, its demo in the kitchen sink. */
export function generatedTree(name: string, demo: boolean): FileTree {
  const packages: FileTree = { features: { [name]: renamedTree("counter", name) } };
  const apps: FileTree = { [`${name}-app`]: renamedTree("counter-app", name) };
  if (demo) {
    packages.demos = demosTree(name);
    apps["kitchen-sink-demo"] = kitchenSinkTree(name);
  }
  return { packages, apps };
}
