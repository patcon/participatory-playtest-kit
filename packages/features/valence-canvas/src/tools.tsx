import { useRoom } from "@workspace/room/react";
import { DataInputsPane, SimulatorPane } from "@workspace/valence/tools";
import { valenceCanvas } from "./feature.ts";
import { useTouchSims } from "./simulation/index.ts";
import { valenceStreams } from "./streams.ts";

/** Simulated phones, touching the canvas as valence's sims react to a scene they share. */
export function Simulator({ uuid }: { uuid: string }) {
  const sims = useTouchSims(uuid);
  return <SimulatorPane sims={sims} start={sims.start} />;
}

/** The data inputs that valence's traces can colour, group and order phones by, as in valence's Data pane. */
export function Data({ uuid }: { uuid: string }) {
  const { view, act, streams } = useRoom(valenceCanvas, uuid, "emcee");
  return (
    <DataInputsPane
      inputs={view?.valence.inputs}
      onChange={(inputs) => void act({ type: "inputs", inputs })}
      streams={valenceStreams(streams)}
    />
  );
}
