import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { createTemplate } from "bingo";
import { z } from "zod";

import pkgJson from "../package.json" with { type: "json" };

/**
 * The generator copies these apps (`--demo` adds counter-demo beside counter), so
 * each template is always a real app that is linted, type-checked and built with
 * the rest of the workspace.
 */
export type SourceApp = "counter" | "counter-demo";

export function sourceDir(app: SourceApp): string {
  return fileURLToPath(new URL(`../../../apps/${app}/`, import.meta.url));
}

/** Generated, local or installed output that must not be copied. */
const SKIP = new Set(["node_modules", ".cloudflare", ".wrangler", "dist"]);

/** A directory of text files, as Bingo writes them. */
interface FileTree {
  [name: string]: string | FileTree;
}

type Rename = { file: string; from: string; to: (name: string) => string };

type Source = {
  /** Where the app's own name appears. Each `from` must match at least once. */
  renames: Array<Rename>;
  /**
   * The name appears nowhere else, so any copy of it left after renaming is drift.
   * "counter" also names the Counter agent, so it cannot be checked this way.
   */
  checkLeftovers: boolean;
  /** Where to start replacing the starter Counter agent. */
  starterFiles: string;
};

/** Where `counter`'s name appears as the name of the app a demo imports from. */
const IMPORTS_COUNTER = [
  "src/main.tsx",
  "src/tools.tsx",
  "worker/index.ts",
  "tests/server.test.ts",
].map((file): Rename => ({ file, from: 'from "counter/', to: (name) => `from "${name}/` }));

/**
 * A change to a source app's name occurrences fails the generator instead of leaving its name behind.
 * `name` is the generated app's; with `--demo`, the demo app is `<name>-demo` and imports from `<name>`.
 */
const SOURCES: Record<SourceApp, Source> = {
  counter: {
    renames: [
      { file: "package.json", from: '"name": "counter"', to: (name) => `"name": "${name}"` },
      { file: "cloudflare.config.ts", from: 'name: "counter"', to: (name) => `name: "${name}"` },
      { file: "README.md", from: "# counter\n", to: (name) => `# ${name}\n` },
      { file: "README.md", from: "vp run counter#", to: (name) => `vp run ${name}#` },
      { file: "README.md", from: "`counter/", to: (name) => `\`${name}/` },
    ],
    checkLeftovers: false,
    starterFiles: "shared/counter.ts (the feature) and src/views.tsx (its screens)",
  },
  "counter-demo": {
    renames: [
      {
        file: "package.json",
        from: '"name": "counter-demo"',
        to: (name) => `"name": "${name}-demo"`,
      },
      {
        file: "package.json",
        from: '"counter": "workspace:*"',
        to: (name) => `"${name}": "workspace:*"`,
      },
      {
        file: "cloudflare.config.ts",
        from: 'name: "counter-demo"',
        to: (name) => `name: "${name}-demo"`,
      },
      { file: "README.md", from: "# counter-demo\n", to: (name) => `# ${name}-demo\n` },
      { file: "README.md", from: "vp run counter-demo#", to: (name) => `vp run ${name}-demo#` },
      { file: "README.md", from: "../counter/", to: (name) => `../${name}/` },
      { file: "README.md", from: "`counter`", to: (name) => `\`${name}\`` },
      { file: "README.md", from: "apps/counter`", to: (name) => `apps/${name}\`` },
      { file: "src/index.css", from: '"../../counter/src"', to: (name) => `"../../${name}/src"` },
      ...IMPORTS_COUNTER,
    ],
    checkLeftovers: true,
    starterFiles: "src/main.tsx (which screen plays each role) and src/tools.tsx (the tool panes)",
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
      throw new Error(`Template drift: expected ${JSON.stringify(from)} in apps/${app}/${file}`);
    }
    dir[base] = content.replaceAll(from, to(name));
  }
  const leftovers = checkLeftovers ? filesContaining(files, app) : [];
  if (leftovers.length > 0) {
    throw new Error(
      `Template drift: ${JSON.stringify(app)} left in apps/${app}/${leftovers.join(", ")}; add it to SOURCES`,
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
      .describe("App name (package name and Cloudflare Worker name)"),
    demo: z
      .boolean()
      .optional()
      .describe(
        "Also make <name>-demo from apps/counter-demo: the app inside the /:uuid/demo shell",
      ),
  },

  produce({ options }) {
    const { name, demo } = options;
    const app = readTree(sourceDir("counter"));
    applyRenames(app, "counter", name);
    const starters = [`apps/${name}: ${SOURCES.counter.starterFiles}`];
    if (demo) {
      starters.push(`apps/${name}-demo: ${SOURCES["counter-demo"].starterFiles}`);
    }
    return {
      // With --demo, Bingo writes into apps/ itself: the app and its demo side by side.
      files: demo ? { [name]: app, [`${name}-demo`]: demoTree(name) } : app,
      suggestions: [
        `Run \`vp run -t ${demo ? `${name}-demo` : name}#build\` before your first commit: it builds the workspace packages the app uses and writes .cloudflare/types, which the pre-commit type check reads.`,
        `Run \`vp run ${demo ? `${name}-demo` : name}#dev\` to start it locally.`,
        `Replace the starter counter in ${starters.join("; in ")}.`,
        `Deploy with \`vp run ${demo ? `${name}-demo` : name}#deploy\` (needs \`cf\` login).`,
      ],
    };
  },
});

export function demoTree(name: string): FileTree {
  const files = readTree(sourceDir("counter-demo"));
  applyRenames(files, "counter-demo", name);
  return files;
}
