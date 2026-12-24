import { Button } from "@workspace/ui/components/shadcn/button";
import { downloadDataset } from "@workspace/ui/lib/download-dataset";
import { DownloadIcon } from "lucide-react";
import type { Item } from "../playlist.ts";
import { RESPONSES_INPUT, responsesDataset } from "../responses.ts";

/** Downloads everyone's responses to every saved item as a dataset. */
export function ExportResponses({ items }: { items: ReadonlyArray<Item> }) {
  const dataset = responsesDataset(items);
  const [saved, people] = [Object.keys(dataset.columns).length, dataset.ids.length];
  return (
    <div className="flex flex-col gap-1 text-sm">
      <Button
        className="self-start"
        disabled={saved === 0}
        onClick={() => downloadDataset("valence-statements", dataset)}
        variant="outline"
      >
        <DownloadIcon />
        Export JSON
      </Button>
      <p className="text-muted-foreground">
        {saved === 0
          ? "Captured statements appear here, with everyone's responses."
          : `${people} ${people === 1 ? "person" : "people"} by ${saved} captured ${saved === 1 ? "statement" : "statements"}. The front's traces can use it too: pick “${RESPONSES_INPUT}” in the Front tool's options.`}
      </p>
    </div>
  );
}
