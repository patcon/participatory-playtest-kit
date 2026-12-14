import { useState } from "react";
import { RotateCcwIcon } from "lucide-react";
import { useRoom } from "room/react";
import { Button } from "@workspace/ui/components/button";
import { arrivals } from "arrivals/feature";
import { useArrivalSims } from "arrivals/simulation";

/** The most sims one tab runs. Past this, every view fans out to every sim in the tab and the page lags. */
const MAX_SIMS = 50;

export function Simulator({ uuid }: { uuid: string }) {
  const sims = useArrivalSims(uuid);
  const [size, setSize] = useState(20);
  const valid = Number.isInteger(size) && size >= 1 && size <= MAX_SIMS;
  return (
    <div className="flex flex-col gap-3 text-sm">
      <div className="flex items-center gap-2">
        <input
          aria-label="Simulated people"
          className="h-8 w-20 rounded-md border bg-transparent px-2 tabular-nums disabled:opacity-50"
          disabled={sims.running}
          max={MAX_SIMS}
          min={1}
          onChange={(event) => setSize(Number(event.target.value))}
          type="number"
          value={String(size)}
        />
        {sims.running ? (
          <Button variant="outline" onClick={sims.stop}>
            Stop
          </Button>
        ) : (
          <Button disabled={!valid} onClick={() => sims.start(size)}>
            Start
          </Button>
        )}
      </div>
      <p className="text-muted-foreground tabular-nums" data-testid="sim-status">
        {sims.running
          ? `${sims.open}/${sims.ids.length} connected · ${sims.actions} ready`
          : valid
            ? `${sims.actions} ready last run`
            : `1 to ${MAX_SIMS}`}
      </p>
    </div>
  );
}

/**
 * Back to the first screen: this tab's sims stopped first, so they don't fill the room straight
 * back up, then the room reset as the emcee resets it. Phones stay in the room and keep counting.
 */
export function ResetDemo({ uuid }: { uuid: string }) {
  const sims = useArrivalSims(uuid);
  const { status, act } = useRoom(arrivals, uuid, "emcee");
  return (
    <div className="flex flex-col items-start gap-3 text-sm">
      <p className="text-muted-foreground">
        Back to Arriving, cancelling any simulated participants.
      </p>
      <Button
        disabled={status !== "open"}
        onClick={() => {
          sims.stop();
          void act({ type: "reset" });
        }}
        variant="destructive"
      >
        <RotateCcwIcon />
        Reset demo
      </Button>
    </div>
  );
}
