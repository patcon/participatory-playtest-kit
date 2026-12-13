import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { createTemplate } from "bingo";
import { z } from "zod";

import pkgJson from "../package.json" with { type: "json" };

/**
 * The generator copies one of these apps (`--demo` picks counter-demo), so each
 * template is always a real app that is linted, type-checked and built with the
 * rest of the workspace.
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

/** A change to a source app's name occurrences fails the generator instead of leaving its name behind. */
const SOURCES: Record<SourceApp, Source> = {
  counter: {
    renames: [
      { file: "package.json", from: '"name": "counter"', to: (name) => `"name": "${name}"` },
      { file: "cloudflare.config.ts", from: 'name: "counter"', to: (name) => `name: "${name}"` },
      { file: "README.md", from: "# counter\n", to: (name) => `# ${name}\n` },
      { file: "README.md", from: "vp run counter#", to: (name) => `vp run ${name}#` },
    ],
    checkLeftovers: false,
    starterFiles: "worker/index.ts, shared/counter.ts and src/views.tsx",
  },
  "counter-demo": {
    renames: [
      { file: "package.json", from: '"name": "counter-demo"', to: (name) => `"name": "${name}"` },
      {
        file: "cloudflare.config.ts",
        from: 'name: "counter-demo"',
        to: (name) => `name: "${name}"`,
      },
      { file: "README.md", from: "# counter-demo\n", to: (name) => `# ${name}\n` },
      { file: "README.md", from: "vp run counter-demo#", to: (name) => `vp run ${name}#` },
    ],
    checkLeftovers: true,
    starterFiles:
      "worker/index.ts, shared/counter.ts and src/views.tsx; src/main.tsx picks the view for each role",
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
    const content = files[file];
    if (typeof content !== "string" || !content.includes(from)) {
      throw new Error(`Template drift: expected ${JSON.stringify(from)} in apps/${app}/${file}`);
    }
    files[file] = content.replaceAll(from, to(name));
  }
  const leftovers = checkLeftovers ? filesContaining(files, app) : [];
  if (leftovers.length > 0) {
    throw new Error(
      `Template drift: ${JSON.stringify(app)} left in apps/${app}/${leftovers.join(", ")}; add it to RENAMES`,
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
      .describe("Copy apps/counter-demo: the app inside the /:uuid/demo shell"),
  },

  produce({ options }) {
    const app: SourceApp = options.demo ? "counter-demo" : "counter";
    const files = readTree(sourceDir(app));
    applyRenames(files, app, options.name);
    return {
      files,
      suggestions: [
        `Run \`vp run -t ${options.name}#build\` before your first commit: it builds the workspace packages the app uses and writes .cloudflare/types, which the pre-commit type check reads.`,
        `Run \`vp run ${options.name}#dev\` to start it locally.`,
        `Replace the Counter agent in ${SOURCES[app].starterFiles} with your own.`,
        `Deploy with \`vp run ${options.name}#deploy\` (needs \`cf\` login).`,
      ],
    };
  },
});
