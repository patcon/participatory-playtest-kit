import { useParticipantId, useRoom, useStream } from "@workspace/room/react";
import type { StreamStore } from "@workspace/room/client";
import type { StreamsOf } from "@workspace/room";
import { EmceeLayout, PhoneHeader } from "@workspace/ui/components/emcee-layout";
import { FrontLayout } from "@workspace/ui/components/front-layout";
import { valence } from "./feature.ts";
import type { ValenceTypes } from "./feature.ts";
import { PhoneBars } from "./front/PhoneBars.tsx";
import { phoneSummary } from "./front/phoneSummary.ts";
import type { PhoneSummary } from "./front/phoneSummary.ts";
import { formatValence } from "./remote/lib/valenceColor.ts";

type Streams = StreamStore<StreamsOf<ValenceTypes>>;

/** How many phones there are, and their mean valence while any has one. */
function Heading({ summary }: { summary: PhoneSummary }) {
  return (
    <div className="flex items-baseline justify-between text-2xl font-semibold">
      <span>{summary.phones === 1 ? "1 phone" : `${summary.phones} phones`}</span>
      {summary.mean !== null && (
        <span className="tabular-nums">{`Mean ${formatValence(summary.mean)}`}</span>
      )}
    </div>
  );
}

/** The axis's ends. */
function AxisEnds() {
  return (
    <div className="flex justify-between text-xl text-muted-foreground">
      <span>−1</span>
      <span>+1</span>
    </div>
  );
}

/**
 * Every phone as a bar towards −1 or +1, live, with no names, and the room's mean. Reads the
 * stream on its own, so a batch re-renders only this.
 */
function Phones({ streams }: { streams: Streams }) {
  const valences = useStream(streams, "valence");
  const phones = [...valences].map(([id, v]) => ({ id, v }));
  return (
    <div className="flex size-full flex-col gap-4 p-8">
      <Heading summary={phoneSummary(phones)} />
      <AxisEnds />
      {phones.length === 0 ? (
        <p className="flex flex-1 items-center justify-center text-center text-3xl text-muted-foreground">
          Scan the QR code to join.
        </p>
      ) : (
        <PhoneBars phones={phones} />
      )}
    </div>
  );
}

/** The room's shared screen: every phone's bar and the mean, under a header whose QR button lets people join. */
export function Front({ uuid }: { uuid: string }) {
  const { status, streams } = useRoom(valence, uuid, "front");
  return (
    <div className="grid min-h-64 place-self-stretch">
      <FrontLayout status={status} storageKey={`valence.front-qr.${uuid}`}>
        <Phones streams={streams} />
      </FrontLayout>
    </div>
  );
}

/** /participate. `pid` says who it is, such as the demo's person; this tab's own id by default. */
export function Participate({ uuid, pid }: { uuid: string; pid?: string }) {
  const { status } = useRoom(valence, uuid, "participant", useParticipantId("participate", pid));
  return (
    <div className="relative flex size-full flex-col">
      <PhoneHeader status={status} />
    </div>
  );
}

/** The emcee's phone: the same bars as the front, for now. */
export function Emcee({ uuid }: { uuid: string }) {
  const { status, streams } = useRoom(valence, uuid, "emcee");
  return (
    <EmceeLayout title="Emcee" status={status}>
      <Phones streams={streams} />
    </EmceeLayout>
  );
}
