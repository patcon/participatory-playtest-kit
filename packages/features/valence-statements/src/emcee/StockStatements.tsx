import { PROTESTS } from "@workspace/datasets";
import { Button } from "@workspace/ui/components/shadcn/button";
import type { Item, PlaylistEdit } from "../playlist.ts";
import { STOCK } from "../stocked.ts";

/** The stock statements a demo starts with, and a button to put back any removed from the playlist. */
export function StockStatements({
  items,
  onAdd,
}: {
  /** Undefined until the room's first view. */
  items: ReadonlyArray<Item> | undefined;
  onAdd: (edit: PlaylistEdit) => Promise<void>;
}) {
  const missing = items ? STOCK.filter(({ id }) => !items.some((item) => item.id === id)) : [];
  return (
    <div className="flex flex-col gap-2 rounded-lg border p-3 text-sm" data-testid="stock">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col">
          <span className="truncate font-medium">{PROTESTS.name}</span>
          <span className="text-muted-foreground">
            {`${STOCK.length} statements, ${STOCK.length - missing.length} in the playlist`}
          </span>
        </div>
        <Button
          disabled={missing.length === 0}
          onClick={() => {
            for (const { id, text } of missing) {
              void onAdd({ type: "add", id, text, before: null });
            }
          }}
          size="xs"
          variant="outline"
        >
          Add missing
        </Button>
      </div>
      <ol className="flex list-decimal flex-col gap-1 pl-5 text-muted-foreground">
        {STOCK.map(({ id, text }) => (
          <li key={id}>{text}</li>
        ))}
      </ol>
    </div>
  );
}
