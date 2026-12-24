import { parseDataset } from "@workspace/datasets";
import { expect, test } from "vite-plus/test";
import type { Item, Responses } from "./playlist.ts";
import { responsesDataset, withResponses } from "./responses.ts";

const saved = (text: string, responses: Responses): Item => ({
  id: crypto.randomUUID(),
  text,
  saved: { at: 0, responses },
});
/** The columns of statements saying `texts`, each saved. */
const columns = (...texts: Array<string>) =>
  Object.keys(responsesDataset(texts.map((text) => saved(text, { a: 1 }))).columns);
const queued = (text: string): Item => ({ id: crypto.randomUUID(), text, saved: null });

test("a row per person in any saved item, and a column per saved item in order", () => {
  const dataset = responsesDataset([
    saved("Dogs", { a: 0.5, b: null }),
    saved("Cats", { b: -1, c: 0 }),
    queued("Birds"),
  ]);
  expect(dataset).toEqual({
    producedBy: "Valence statements",
    ids: ["a", "b", "c"],
    columns: {
      Dogs: { kind: "number", values: [0.5, null, null] },
      Cats: { kind: "number", values: [null, -1, 0] },
    },
  });
  expect(Object.keys(dataset.columns)).toEqual(["Dogs", "Cats"]);
  expect(parseDataset(structuredClone(dataset))).toEqual({ dataset });
});

test("the same text again gets a number, past any text that already has it", () => {
  expect(columns("Dogs", "Dogs", "Dogs")).toEqual(["Dogs", "Dogs (2)", "Dogs (3)"]);
  expect(columns("Dogs", "Dogs (2)", "Dogs")).toEqual(["Dogs", "Dogs (2)", "Dogs (3)"]);
});

test("the inputs gain the responses once there are any", () => {
  const input = { id: "survey", source: { kind: "sample", sample: "opinions", seed: 1 } } as const;
  expect(withResponses([input], [queued("Dogs")])).toEqual([input]);
  const items = [saved("Dogs", { a: 1 })];
  const [first, second] = withResponses([input], items);
  expect(first).toEqual(input);
  expect(second?.source).toEqual({ kind: "table", dataset: responsesDataset(items) });
});
