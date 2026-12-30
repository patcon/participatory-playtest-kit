import { SimulatorPane } from "@workspace/valence/tools";
import { useTouchSims } from "./simulation/index.ts";

/** Simulated phones, touching the canvas as people do who are watching a scene together. */
export function Simulator({ uuid }: { uuid: string }) {
  const sims = useTouchSims(uuid);
  return <SimulatorPane sims={sims} start={sims.start} />;
}
