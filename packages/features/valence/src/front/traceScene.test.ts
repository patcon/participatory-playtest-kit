import type { DataInput, Dataset } from "@workspace/datasets";
import { hexToRgb, levelColour, MISSING } from "@workspace/ui/lib/data-colours";
import { describe, expect, it } from "vite-plus/test";
import { DEFAULT_TRACES } from "../display.ts";
import type { Cluster } from "../feature.ts";
import { valenceRgb } from "../remote/lib/valenceColor.ts";
import type { PhoneRow } from "./phoneSummary.ts";
import { traceScene } from "./traceScene.ts";

const SURVEY: Dataset = {
  producedBy: "Survey",
  ids: ["a", "b", "c"],
  columns: {
    home: { kind: "label", levels: ["rural", "urban"], ordered: false, codes: [1, 0, -1] },
    age: { kind: "number", values: [40, 20, 30] },
  },
};
const INPUTS: Array<DataInput> = [{ id: "survey", source: { kind: "table", dataset: SURVEY } }];
const home = { dataset: "survey", column: "home" };
const age = { dataset: "survey", column: "age" };

const row = (id: string, activity: PhoneRow["activity"] = "active"): PhoneRow => ({
  id,
  v: 0.5,
  activity,
});
const PHONES = [row("a"), row("b"), row("c")];
const CLUSTERS = new Map<string, Cluster>([
  [
    "a",
    {
      group: 1,
      neighbours: [
        ["b", 0.5],
        ["gone", 1],
      ],
    },
  ],
  ["b", { group: 0, neighbours: [["a", 0.5]] }],
]);

const scene = (display: Partial<typeof DEFAULT_TRACES>, phones = PHONES) =>
  traceScene({
    phones,
    clusters: CLUSTERS,
    display: { ...DEFAULT_TRACES, ...display },
    inputs: INPUTS,
  });

describe("traceScene", () => {
  it("slots phones by arrival, groups them by the room and colours them by valence, by default", () => {
    const { cursors, legend } = scene({});
    expect(cursors.map((c) => c.slot)).toEqual([0, 1, 2]);
    expect(cursors.map((c) => c.group)).toEqual([1, 0, -3]);
    expect(cursors.map((c) => c.color)).toEqual([undefined, undefined, undefined]);
    expect(legend).toBeNull();
  });

  it("colours by the room's groups", () => {
    const { cursors, legend } = scene({ colorBy: { by: "group" } });
    expect(cursors.map((c) => c.color)).toEqual([
      hexToRgb(levelColour(1)),
      hexToRgb(levelColour(0)),
      hexToRgb(MISSING),
    ]);
    expect(legend).toBeNull();
  });

  it("slots by a column's value, those without one last", () => {
    expect(scene({ orderBy: { by: "column", column: age } }).cursors.map((c) => c.slot)).toEqual([
      2, 0, 1,
    ]);
    expect(scene({ orderBy: { by: "column", column: home } }).cursors.map((c) => c.slot)).toEqual([
      1, 0, 2,
    ]);
  });

  it("groups by a label's levels, a phone without one alone", () => {
    expect(scene({ groupBy: { by: "column", column: home } }).cursors.map((c) => c.group)).toEqual([
      1, 0, -3,
    ]);
  });

  it("colours by a column with its legend, by valence with none, and an idle phone yellow either way", () => {
    const byHome = scene({ colorBy: { by: "column", column: home } }, [
      ...PHONES,
      row("d", "idle"),
    ]);
    expect(byHome.legend?.title).toBe("home");
    expect(byHome.cursors.map((c) => c.color)).toEqual([
      hexToRgb(levelColour(1)),
      hexToRgb(levelColour(0)),
      hexToRgb(MISSING),
      valenceRgb(null, { idle: true }),
    ]);
    const byValence = scene({ colorBy: { by: "valence" } }, [row("a"), row("d", "idle")]);
    expect(byValence.cursors.map((c) => c.color)).toEqual([
      undefined,
      valenceRgb(null, { idle: true }),
    ]);
  });

  it("treats a column the room doesn't have as no value for anyone", () => {
    const gone = { dataset: "gone", column: "home" };
    const { cursors } = scene({
      orderBy: { by: "column", column: gone },
      colorBy: { by: "column", column: gone },
    });
    expect(cursors.map((c) => c.slot)).toEqual([0, 1, 2]);
    expect(cursors.every((c) => c.color?.join() === hexToRgb(MISSING).join())).toBe(true);
  });
});
