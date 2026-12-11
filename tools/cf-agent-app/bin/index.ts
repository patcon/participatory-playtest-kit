#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { runTemplate, runTemplateCli } from "bingo";
import { z } from "zod";

import template from "../src/template.ts";

/**
 * Vite+ runs local generators from their own parent folder (tools/). Generated apps
 * belong in apps/, so `--directory` is resolved from there. The path handed to Bingo
 * stays relative to the working directory: Vite+ finds the new package by the
 * relative paths it writes, then installs and formats it.
 */
const APPS_DIR = fileURLToPath(new URL("../../../apps/", import.meta.url));

async function main() {
  if (
    process.env.VP_CREATE_INTERACTIVE !== "0" ||
    process.argv.includes("--help") ||
    process.argv.includes("--version")
  ) {
    return await runTemplateCli(template);
  }

  // Add CLI entries here when adding options to src/template.ts.
  const { values } = parseArgs({
    options: {
      demo: { type: "boolean" },
      directory: { type: "string" },
      name: { type: "string" },
      offline: { type: "boolean" },
      "skip-requests": { type: "boolean" },
      "skip-files": { type: "boolean" },
      "skip-scripts": { type: "boolean" },
    },
  });
  const options = z.object(template.options).parse(values);
  // Relative to apps/; defaults to the app name.
  const appDir = values.directory?.trim() || options.name;
  const directory = path.relative(process.cwd(), path.join(APPS_DIR, appDir));
  if (fs.existsSync(directory)) {
    throw new Error(`Directory already exists: apps/${appDir}`);
  }

  const { suggestions = [] } = await runTemplate(template, {
    directory,
    mode: "setup",
    options,
    offline: values.offline,
    skips: {
      requests: values["skip-requests"],
      files: values["skip-files"],
      scripts: values["skip-scripts"],
    },
  });
  process.stdout.write(suggestions.map((line) => `${line}\n`).join(""));
  return 0;
}

try {
  process.exitCode = await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
