import { useRoom } from "@workspace/room/react";
import { DataInputsPane, SimulatorPane } from "@workspace/valence/tools";
import { ExportResponses } from "./emcee/ExportResponses.tsx";
import { StockStatements } from "./emcee/StockStatements.tsx";
import { valenceStatements } from "./feature.ts";
import { useOpinionSims } from "./simulation/index.ts";

/** Simulated phones, each with its own answer to every statement. */
export function Simulator({ uuid }: { uuid: string }) {
  const sims = useOpinionSims(uuid);
  return <SimulatorPane sims={sims} start={sims.start} />;
}

/**
 * The stock statements to ask, and the responses captured so far, to export, over the data inputs the emcee loads, as valence's Data
 * pane has them. The responses are an input of their own, so they're not among those to change.
 */
export function Data({ uuid }: { uuid: string }) {
  const { view, act, streams } = useRoom(valenceStatements, uuid, "emcee");
  return (
    <div className="flex flex-col gap-4">
      <StockStatements items={view?.items} onAdd={act} />
      <ExportResponses items={view?.items ?? []} />
      <DataInputsPane
        inputs={view?.valence.inputs}
        onChange={(inputs) => void act({ type: "inputs", inputs })}
        streams={streams}
      />
    </div>
  );
}
