import { useState } from "react";
import { useRoom } from "room/react";
import { Button } from "@workspace/ui/components/button";
import { arrivals } from "../shared/arrivals.ts";

// Stand-ins until the kit's screens are ported: each shows its role's view as the room sends it.

function Raw({ view }: { view: unknown }) {
  return <pre className="p-4 text-xs">{JSON.stringify(view, null, 2)}</pre>;
}

export function Front({ uuid }: { uuid: string }) {
  const { view } = useRoom(arrivals, uuid, "front");
  return <Raw view={view} />;
}

/** An id kept per tab, so a reload is the same participant and another tab someone else. */
function tabPid(): string {
  const key = "arrivals.pid.participate";
  const own = sessionStorage.getItem(key) ?? crypto.randomUUID().slice(0, 8);
  sessionStorage.setItem(key, own);
  return own;
}

/** /participate. `pid` says who it is, such as the demo's person; this tab's own id by default. */
export function Participate({ uuid, pid }: { uuid: string; pid?: string }) {
  const [own] = useState(() => pid ?? tabPid());
  const { view, status, act } = useRoom(arrivals, uuid, "participant", own);
  return (
    <div className="flex flex-col items-start gap-2 p-4">
      <Button disabled={status !== "open"} onClick={() => void act({ type: "ready" })}>
        Ready for Demo
      </Button>
      <Raw view={view} />
    </div>
  );
}

/** The emcee. `previewPid` is for its preview's participant, which the stand-in doesn't have yet. */
export function Emcee({ uuid }: { uuid: string; previewPid?: string }) {
  const { view, status, act } = useRoom(arrivals, uuid, "emcee");
  return (
    <div className="flex flex-col items-start gap-2 p-4">
      <Button disabled={status !== "open"} onClick={() => void act({ type: "reset" })}>
        Reset
      </Button>
      <Raw view={view} />
    </div>
  );
}
