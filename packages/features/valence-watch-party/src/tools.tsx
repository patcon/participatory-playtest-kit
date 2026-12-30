import { SwitchField } from "@workspace/ui/components/switch-field";
import { parseOneOf, useSessionState } from "@workspace/ui/hooks/use-session-state";
import { SimulatorPane } from "@workspace/valence/tools";
import { useTouchSims } from "./simulation/index.ts";

/** Simulated phones, touching the canvas as people do who are watching a scene together. */
export function Simulator({ uuid }: { uuid: string }) {
  const sims = useTouchSims(uuid);
  const [always, setAlways] = useSessionState(
    "valence-watch-party:simulator:always-touching",
    parseOneOf([true, false]),
    false,
  );
  return (
    <SimulatorPane
      sims={sims}
      start={(size) => {
        sims.setAlwaysTouching(always);
        sims.start(size);
      }}
    >
      <SwitchField
        checked={always}
        label="Sims always touching"
        onChange={(on) => {
          setAlways(on);
          sims.setAlwaysTouching(on);
        }}
      />
    </SimulatorPane>
  );
}
