import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { createTemplate } from "bingo";
import { z } from "zod";

import pkgJson from "../package.json" with { type: "json" };

/**
 * The generator copies this app, so the template is always a real app that is
 * linted, type-checked and built with the rest of the workspace.
 */
export const SOURCE_APP = fileURLToPath(new URL("../../../apps/counter/", import.meta.url));

/** Generated, local or installed output that must not be copied. */
const SKIP = new Set(["node_modules", ".cloudflare", ".wrangler", "dist"]);

/** A directory of text files, as Bingo writes them. */
interface FileTree {
  [name: string]: string | FileTree;
}

type Rename = { file: string; from: string; to: (name: string) => string };

/**
 * Where the source app's own name appears. Each `from` must match at least once,
 * so a change to the counter app fails the generator instead of leaving "counter" behind.
 */
const RENAMES: Array<Rename> = [
  { file: "package.json", from: '"name": "counter"', to: (name) => `"name": "${name}"` },
  { file: "cloudflare.config.ts", from: 'name: "counter"', to: (name) => `name: "${name}"` },
  { file: "README.md", from: "# counter\n", to: (name) => `# ${name}\n` },
  { file: "README.md", from: "vp run counter#", to: (name) => `vp run ${name}#` },
];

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

export function applyRenames(files: FileTree, name: string): void {
  for (const { file, from, to } of RENAMES) {
    const content = files[file];
    if (typeof content !== "string" || !content.includes(from)) {
      throw new Error(`Template drift: expected ${JSON.stringify(from)} in apps/counter/${file}`);
    }
    files[file] = content.replaceAll(from, to(name));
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
  },

  produce({ options }) {
    const files = readTree(SOURCE_APP);
    applyRenames(files, options.name);
    return {
      files,
      suggestions: [
        `Run \`vp run ${options.name}#dev\` to start it locally.`,
        "Replace the Counter agent in worker/index.ts, shared/counter.ts and src/App.tsx with your own.",
        `Deploy with \`vp run ${options.name}#deploy\` (needs \`cf\` login).`,
      ],
    };
  },
});
