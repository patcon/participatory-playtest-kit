import { useState } from "react";
import type { ChangeEvent } from "react";
import { aboutSource, datasetOf, parseDataset, SAMPLE_IDS, SAMPLES } from "@workspace/datasets";
import type { DataInput, Dataset, SampleId } from "@workspace/datasets";
import { Button } from "@workspace/ui/components/shadcn/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/shadcn/select";
import { ColumnSummary } from "@workspace/ui/components/column-summary";

const SAMPLE_ITEMS = SAMPLE_IDS.map((id) => ({ label: SAMPLES[id].name, value: id }));

function randomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
}

/** Saves `dataset` as `<name>.json`. */
function download(name: string, dataset: Dataset) {
  const blob = new Blob([JSON.stringify(dataset, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${name}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url));
}

/** A dataset from a JSON file, or why it isn't one. */
async function readDataset(file: File): Promise<{ dataset: Dataset } | { error: string }> {
  try {
    return parseDataset(JSON.parse(await file.text()));
  } catch {
    return { error: "Not JSON." };
  }
}

/** `base`, or else `base (2)`, `base (3)` and so on: the first id no input has. */
function freeId(base: string, inputs: ReadonlyArray<DataInput>): string {
  const taken = new Set(inputs.map((input) => input.id));
  let id = base;
  for (let n = 2; taken.has(id); n += 1) {
    id = `${base} (${n})`;
  }
  return id;
}

/** Whether `sample` is among the inputs already. */
const hasSample = (inputs: ReadonlyArray<DataInput>, sample: SampleId) =>
  inputs.some(({ source }) => source.kind === "sample" && source.sample === sample);

function InputCard({
  input,
  ids,
  onRemove,
}: {
  input: DataInput;
  ids: ReadonlyArray<string>;
  onRemove: () => void;
}) {
  const about = aboutSource(input.source);
  const dataset = datasetOf(input.source, ids);
  return (
    <div className="flex flex-col gap-2 rounded-lg border p-3" data-testid="data-input">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col">
          <span className="truncate font-medium">{about.name ?? input.id}</span>
          <span className="truncate text-muted-foreground">{about.producedBy}</span>
        </div>
        <div className="flex shrink-0 gap-1">
          <Button onClick={() => download(input.id, dataset)} size="xs" variant="outline">
            Export
          </Button>
          <Button onClick={onRemove} size="xs" variant="ghost">
            Remove
          </Button>
        </div>
      </div>
      <ul className="flex flex-col gap-2">
        {Object.entries(dataset.columns).map(([name, column]) => (
          <ColumnSummary column={column} key={name} name={name} />
        ))}
        {Object.entries(dataset.graphs ?? {}).map(([name, graph]) => (
          <li className="flex justify-between gap-2" key={`graph ${name}`}>
            <span className="font-medium">{name}</span>
            <span className="text-muted-foreground tabular-nums">{`graph, ${graph.i.length} ${graph.i.length === 1 ? "edge" : "edges"}`}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * A room's data inputs, summarised over the people `ids`: add a sample or import a JSON dataset,
 * and export or remove each. Every change hands the whole new list to `onChange`.
 */
export function DataPane({
  inputs,
  ids,
  onChange: setInputs,
}: {
  inputs: ReadonlyArray<DataInput>;
  ids: ReadonlyArray<string>;
  onChange: (inputs: Array<DataInput>) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const addSample = (sample: SampleId) => {
    if (!hasSample(inputs, sample)) {
      setInputs([
        ...inputs,
        { id: freeId(sample, inputs), source: { kind: "sample", sample, seed: randomSeed() } },
      ]);
    }
  };
  const importFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) {
      return;
    }
    const read = await readDataset(file);
    if ("error" in read) {
      setError(`${file.name}: ${read.error}`);
      return;
    }
    setError(null);
    const id = freeId(file.name.replace(/\.json$/i, "") || "data", inputs);
    setInputs([...inputs, { id, source: { kind: "table", dataset: read.dataset } }]);
  };
  return (
    <div className="flex flex-col gap-3 text-sm">
      <Select<SampleId>
        items={SAMPLE_ITEMS}
        onValueChange={(sample, details) => {
          // A pick adds the sample; the select itself stays on its placeholder.
          details.cancel();
          if (sample !== null) {
            addSample(sample);
          }
        }}
        value={null}
      >
        <SelectTrigger aria-label="Add a sample dataset" className="w-full">
          <SelectValue placeholder="Add a sample…" />
        </SelectTrigger>
        <SelectContent>
          {SAMPLE_ITEMS.map((item) => (
            <SelectItem
              disabled={hasSample(inputs, item.value)}
              key={item.value}
              value={item.value}
            >
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <label className="flex flex-col gap-1">
        <span className="font-medium">Import JSON</span>
        <input
          accept=".json,application/json"
          className="text-muted-foreground file:mr-2 file:rounded-md file:border file:bg-transparent file:px-2 file:py-0.5 file:text-foreground"
          onChange={(event) => void importFile(event)}
          type="file"
        />
      </label>
      {error && (
        <p className="text-destructive" role="alert">
          {error}
        </p>
      )}
      {inputs.length === 0 ? (
        <p className="text-muted-foreground">No data yet. Add a sample or import a file.</p>
      ) : (
        inputs.map((input) => (
          <InputCard
            ids={ids}
            input={input}
            key={input.id}
            onRemove={() => setInputs(inputs.filter((other) => other.id !== input.id))}
          />
        ))
      )}
    </div>
  );
}
