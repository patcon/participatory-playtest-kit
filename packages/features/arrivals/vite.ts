import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";

/** This package's public folder: the favicon, and the jungle's sounds once built. */
const PUBLIC_DIR = fileURLToPath(new URL("./public", import.meta.url));

/** Builds a sound program's files into the public folder. Each does nothing when they're up to date. */
const SOUND_BUILDS = [{ name: "the jungle's sounds", script: "scripts/jungle/build.py" }];

/**
 * What an app that shows arrivals' screens needs from Vite: this package's public folder as the
 * app's, and before every production build, the sounds built, failing the build if they can't
 * be, so a deploy never ships a silent jungle. Dev doesn't build them.
 */
export function arrivalsAssets(): Array<Plugin> {
  return [
    {
      name: "arrivals:public-dir",
      config: () => ({ publicDir: PUBLIC_DIR }),
    },
    {
      name: "arrivals:build-sounds",
      apply: "build",
      applyToEnvironment: (environment) => environment.name === "client",
      buildStart() {
        for (const { name, script } of SOUND_BUILDS) {
          const result = spawnSync(
            "uv",
            ["run", "--quiet", fileURLToPath(new URL(script, import.meta.url))],
            { stdio: "inherit" },
          );
          if (result.error ?? result.status !== 0) {
            this.error(
              `Couldn't build ${name} (${result.error?.message ?? `exit ${result.status}`}). ` +
                `Run \`uv run ${script}\` in packages/features/arrivals, and follow what it says.`,
            );
          }
        }
      },
    },
  ];
}
