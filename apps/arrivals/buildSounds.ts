import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";

/** A script that builds some of the app's sound files (gitignored), run with uv. */
export interface SoundBuild {
  /** What it builds, for the error if it fails: "the jungle's sounds". */
  name: string;
  /** The script, relative to this app's root. */
  script: string;
}

/**
 * Runs each sound build before every production build, deploys and the `-demo` app's included, so
 * the sound files are there and current. Each should be quick when its files are already up to
 * date. Fails the build if one fails, rather than deploying sounds that play nothing. Needs uv,
 * plus whatever each script does.
 */
export function buildSounds(builds: ReadonlyArray<SoundBuild>): Plugin {
  return {
    name: "arrivals:build-sounds",
    apply: "build",
    // Once, not again for the Worker's build.
    applyToEnvironment: (environment) => environment.name === "client",
    buildStart() {
      for (const { name, script } of builds) {
        const result = spawnSync(
          "uv",
          ["run", "--quiet", fileURLToPath(new URL(script, import.meta.url))],
          { stdio: "inherit" },
        );
        if (result.error ?? result.status !== 0) {
          this.error(
            `Couldn't build ${name} (${result.error?.message ?? `exit ${result.status}`}). ` +
              `Run \`uv run ${script}\` in apps/arrivals, and follow what it says.`,
          );
        }
      }
    },
  };
}
