import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";

export interface SoundBuild {
  name: string;
  script: string;
}

export function buildSounds(builds: ReadonlyArray<SoundBuild>): Plugin {
  return {
    name: "arrivals:build-sounds",
    apply: "build",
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
