import type { Column, DataInput, Dataset } from "@workspace/datasets";
import type { Item } from "./playlist.ts";

/**
 * The input id the responses go by in the emcee's Front tool. An imported file's input is named
 * after the file, and no file's name has a slash, so none can take it.
 */
export const RESPONSES_INPUT = "Statements / captured";

/** `text`, or else `text (2)`, `text (3)` and so on: the first name not in `taken`. */
function freeName(text: string, taken: ReadonlySet<string>): string {
  let name = text;
  for (let n = 2; taken.has(name); n += 1) {
    name = `${text} (${n})`;
  }
  return name;
}

/**
 * Every saved item's responses as a dataset: a row per person in any of them, and a number column
 * per item, named by its text, in the playlist's order. A person has null where they had no valence
 * or weren't here. As saved items never change or move, a column keeps its name as more are saved.
 */
export function responsesDataset(items: ReadonlyArray<Item>): Dataset {
  const saved = items.flatMap(({ text, saved }) =>
    saved === null ? [] : [{ text, responses: new Map(Object.entries(saved.responses)) }],
  );
  const ids = [...new Set(saved.flatMap(({ responses }) => [...responses.keys()]))];
  const columns = new Map<string, Column>();
  for (const { text, responses } of saved) {
    columns.set(freeName(text, new Set(columns.keys())), {
      kind: "number",
      values: ids.map((id) => responses.get(id) ?? null),
    });
  }
  return { producedBy: "Valence statements", ids, columns: Object.fromEntries(columns) };
}

/**
 * The room's data inputs with the responses after them, once there are any, for traces to colour or
 * order phones by. Made for each view, never kept in state among the inputs the emcee loaded.
 */
export function withResponses(
  inputs: ReadonlyArray<DataInput>,
  items: ReadonlyArray<Item>,
): Array<DataInput> {
  if (items.every((item) => item.saved === null)) {
    return [...inputs];
  }
  return [
    ...inputs,
    { id: RESPONSES_INPUT, source: { kind: "table", dataset: responsesDataset(items) } },
  ];
}
