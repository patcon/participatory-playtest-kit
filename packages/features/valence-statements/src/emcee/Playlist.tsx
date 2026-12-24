import { formatValence, usePhones } from "@workspace/valence/parts";
import type { Streams } from "@workspace/valence/parts";
import { phoneSummary } from "@workspace/valence/phones";
import type { PhoneSummary } from "@workspace/valence/phones";
import { queueOf } from "../playlist.ts";
import type { Item, PlaylistEdit, Responses } from "../playlist.ts";
import { Queue } from "./Queue.tsx";

/** How many phones and their mean valence, "—" when none has one. */
function Summary({ summary: { phones, mean } }: { summary: PhoneSummary }) {
  return (
    <>
      {`${phones} ${phones === 1 ? "phone" : "phones"} · mean `}
      <span className="inline-block min-w-[5ch] font-medium text-foreground">
        {mean === null ? "—" : formatValence(mean)}
      </span>
    </>
  );
}

/** The room now. It reads the stream itself, so a batch re-renders only this. */
function LiveSummary({ streams }: { streams: Streams }) {
  return (
    <p className="px-1 text-sm text-muted-foreground tabular-nums" data-testid="live-summary">
      <Summary summary={phoneSummary(usePhones(streams))} />
    </p>
  );
}

function summaryOf(responses: Responses): PhoneSummary {
  return phoneSummary(Object.entries(responses).map(([id, v]) => ({ activity: null, id, v })));
}

/** What's been captured, latest first, a line each: a press shows a long text whole. */
function Saved({ items }: { items: ReadonlyArray<Item> }) {
  const rows = items.flatMap(({ id, text, saved }) =>
    saved === null ? [] : [{ id, text, summary: summaryOf(saved.responses) }],
  );
  if (rows.length === 0) {
    return null;
  }
  return (
    <section aria-label="Captured" className="flex flex-col gap-1">
      <h2 className="px-1 text-xs font-medium text-muted-foreground">{`Captured (${rows.length})`}</h2>
      <ul className="flex flex-col" data-testid="saved">
        {rows.toReversed().map(({ id, text, summary }) => (
          <li className="border-b py-1.5 last:border-0" key={id}>
            <details className="group px-1 text-sm">
              <summary className="flex cursor-pointer list-none items-baseline gap-3 [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 flex-1 truncate group-open:whitespace-normal">{text}</span>
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                  <Summary summary={summary} />
                </span>
              </summary>
            </details>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The emcee's page: the item on the front with the room's phones and mean, those to come, and what's been captured. */
export function Playlist({
  items,
  streams,
  editing,
  onPick,
  onEdit,
}: {
  items: ReadonlyArray<Item>;
  streams: Streams;
  /** The item being edited in the bar, if any. */
  editing: Item | undefined;
  onPick: (id: string) => void;
  onEdit: (edit: PlaylistEdit) => Promise<void>;
}) {
  const queue = queueOf(items);
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-3">
      {queue.length === 0 ? (
        <div className="grid flex-1 place-items-center p-4 text-center text-sm text-muted-foreground">
          <div>
            <p className="font-medium text-foreground">
              {items.length === 0 ? "No statements yet" : "Every statement is captured"}
            </p>
            <p>Type one below, paste a list, or say it.</p>
          </div>
        </div>
      ) : (
        <Queue
          editing={editing}
          items={queue}
          now={<LiveSummary streams={streams} />}
          onEdit={onEdit}
          onPick={onPick}
        />
      )}
      <Saved items={items} />
    </div>
  );
}
