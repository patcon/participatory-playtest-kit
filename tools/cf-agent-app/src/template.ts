import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { createTemplate } from "bingo";
import { z } from "zod";

import pkgJson from "../package.json" with { type: "json" };

/**
 * The generator copies these packages: the counter feature and its app, and with `--demo` its
 * demo app. So each template is always a real package that is linted, type-checked and built
 * with the rest of the workspace.
 */
export type SourceApp = "counter" | "counter-app" | "counter-demo";

/** Each source's folder, from the repo root. The generated ones go in the same place, renamed. */
export const SOURCE_DIRS: Record<SourceApp, (name: string) => string> = {
  counter: (name) => `packages/features/${name}`,
  "counter-app": (name) => `apps/${name}-app`,
  "counter-demo": (name) => `apps/${name}-demo`,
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

/** Where an app imports from the `counter` feature. */
const importsCounter = (...files: Array<string>) =>
  files.map((file): Rename => ({
    file,
    from: 'from "@workspace/counter/',
    to: (name) => `from "@workspace/${name}/`,
  }));

/** Where an app depends on the `counter` feature and imports its styles. */
const USES_COUNTER: Array<Rename> = [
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
  { file: "README.md", from: "`counter`", to: (name) => `\`${name}\`` },
  {
    file: "README.md",
    from: "`@workspace/counter/",
    to: (name) => `\`@workspace/${name}/`,
  },
  ...importsCounter("worker/index.ts", "tests/server.test.ts"),
];

/** Where each feature's demo manifest lives, one entry per feature. */
export const DEMOS_DIR = "packages/demos";

/** The counter's entry in it, which the counter demo shows. */
const DEMOS_COUNTER = "@workspace/demos/counter";

/** Where the counter demo names it. */
const SHOWS_COUNTER_DEMO = ["src/main.tsx", "README.md"];

/**
 * With `--demo`, the demo's manifest: `packages/demos/src/counter.tsx` copied as `<name>.tsx`, and
 * `packages/demos/package.json` with its entry and its dependency on the feature added.
 */
export function demosTree(name: string): FileTree {
  const dir = fileURLToPath(new URL(`../../../${DEMOS_DIR}/`, import.meta.url));
  const manifest = fs.readFileSync(path.join(dir, "src/counter.tsx"), "utf8");
  const renames: Array<[from: string, to: string]> = [
    ['from "@workspace/counter/', `from "@workspace/${name}/`],
    ['name: "Counter"', `name: ${JSON.stringify(titleOf(name))}`],
  ];
  let renamed = manifest;
  for (const [from, to] of renames) {
    if (!renamed.includes(from)) {
      throw new Error(
        `Template drift: expected ${JSON.stringify(from)} in ${DEMOS_DIR}/src/counter.tsx`,
      );
    }
    renamed = renamed.replaceAll(from, to);
  }
  const pkg = z
    .record(z.string(), z.unknown())
    .parse(JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8")));
  const { exports, dependencies } = z
    .object({
      exports: z.record(z.string(), z.string()),
      dependencies: z.record(z.string(), z.string()),
    })
    .parse(pkg);
  const entry = {
    ...pkg,
    exports: sortedKeys({ ...exports, [`./${name}`]: `./src/${name}.tsx` }),
    dependencies: sortedKeys({ ...dependencies, [`@workspace/${name}`]: "workspace:*" }),
  };
  return {
    "package.json": `${JSON.stringify(entry, null, 2)}\n`,
    src: { [`${name}.tsx`]: renamed },
  };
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
 * `name` is the feature's; its apps are `<name>-app` and `<name>-demo`, and import from `<name>`.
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
      { file: "README.md", from: "counter-demo", to: (name) => `${name}-demo` },
      ...USES_COUNTER,
      ...importsCounter("src/main.tsx"),
    ],
    checkLeftovers: true,
    starterFiles: "src/main.tsx (which screen renders each page)",
  },
  "counter-demo": {
    renames: [
      {
        file: "package.json",
        from: '"name": "counter-demo"',
        to: (name) => `"name": "${name}-demo"`,
      },
      {
        file: "cloudflare.config.ts",
        from: 'name: "counter-demo"',
        to: (name) => `name: "${name}-demo"`,
      },
      { file: "README.md", from: "# counter-demo\n", to: (name) => `# ${name}-demo\n` },
      { file: "README.md", from: "vp run counter-demo#", to: (name) => `vp run ${name}-demo#` },
      ...USES_COUNTER,
      ...SHOWS_COUNTER_DEMO.map((file): Rename => ({
        file,
        from: DEMOS_COUNTER,
        to: (name) => `@workspace/demos/${name}`,
      })),
    ],
    checkLeftovers: true,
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
      .describe(
        "Feature name: packages/features/<name>, and its apps <name>-app (and <name>-demo)",
      ),
    demo: z
      .boolean()
      .optional()
      .describe(
        "Also make <name>-demo from apps/counter-demo: the feature in the /:uuid/demo shell",
      ),
  },

  produce({ options }) {
    const { name, demo } = options;
    const sources = sourcesFor(demo);
    const top = demo ? `${name}-demo` : `${name}-app`;
    return {
      // Bingo writes from the repo root: the feature in packages/features, its apps in apps.
      files: generatedTree(name, sources),
      suggestions: [
        `Run \`vp run -t ${top}#build\` before your first commit: it builds the workspace packages the apps use and writes .cloudflare/types, which the pre-commit type check reads.`,
        `Run \`vp run ${top}#dev\` to start it locally.`,
        `Replace the starter counter in ${starterFiles(name, sources).join("; in ")}.`,
        `Deploy with \`vp run ${top}#deploy\` (needs \`cf\` login).`,
      ],
    };
  },
});

/** Where to start replacing the starter counter, folder by folder. */
function starterFiles(name: string, sources: Array<SourceApp>): Array<string> {
  const files = sources.flatMap((source) => {
    const starter = SOURCES[source].starterFiles;
    return starter === undefined ? [] : [`${SOURCE_DIRS[source](name)}: ${starter}`];
  });
  return sources.includes("counter-demo")
    ? [...files, `${DEMOS_DIR}: src/${name}.tsx (which screen plays each role, and the tool panes)`]
    : files;
}

/** What a run copies: the feature and its app, and with `--demo` its demo app. */
export function sourcesFor(demo: boolean | undefined): Array<SourceApp> {
  return demo ? ["counter", "counter-app", "counter-demo"] : ["counter", "counter-app"];
}

/** One source, copied and renamed for `name`. */
export function renamedTree(app: SourceApp, name: string): FileTree {
  const files = readTree(sourceDir(app));
  applyRenames(files, app, name);
  return files;
}

/** Each source's renamed copy, placed at its folder from the repo root. */
export function generatedTree(name: string, sources: Array<SourceApp>): FileTree {
  const root: FileTree = {};
  for (const source of sources) {
    const segments = SOURCE_DIRS[source](name).split("/");
    const leaf = segments.pop()!;
    let dir = root;
    for (const segment of segments) {
      const next = (dir[segment] ??= {});
      if (typeof next === "string") {
        throw new Error(`${segment} is a file`);
      }
      dir = next;
    }
    dir[leaf] = renamedTree(source, name);
  }
  if (sources.includes("counter-demo")) {
    const packages = root.packages;
    if (typeof packages !== "object") {
      throw new Error("packages is not a folder");
    }
    packages.demos = demosTree(name);
  }
  return root;
}
