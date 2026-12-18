import { datasetOf, firstComponent, seededRng, vectorsFor } from "@workspace/datasets";
import type { Column, ColumnRef, DataInput } from "@workspace/datasets";
import type { RoomSnapshot } from "../feature.ts";

/** Who has no value. */
export const MISSING = "#a3a3a3";

/**
 * A label's levels, in this order (the dataviz reference's categorical slots, an order that keeps
 * neighbours apart for colour-blind eyes). Levels past these share `OTHER`, rather than repeat one.
 */
export const LEVEL_COLOURS: ReadonlyArray<string> = [
  "#257de0",
  "#f47230",
  "#00b894",
  "#f2a600",
  "#ee7fac",
  "#008a17",
  "#6a4ce2",
  "#ec4647",
];

const OTHER = "#737373";

/** A number from low to high: one blue, light to dark. */
export const SCALE: ReadonlyArray<string> = [
  "#9dc8f7",
  "#84b9f3",
  "#6aabf1",
  "#519ced",
  "#338ced",
  "#257de0",
  "#2370cd",
  "#1b64be",
  "#1757ac",
];

/** How the colours read: a swatch per level, or the scale from its low end to its high end. */
export type Legend =
  | { kind: "levels"; levels: Array<{ label: string; colour: string }> }
  | { kind: "scale"; low: string; high: string; stops: ReadonlyArray<string> };

/** The front's dots coloured by one column, and the legend for them. */
export interface DataColours {
  /** The column's name; for a vector, "<name>, first component". */
  title: string;
  /** Each person's fill, by id: everyone asked about, `MISSING` for anyone with no value. */
  fills: Map<string, string>;
  legend: Legend;
  /** Whether anyone has no value, so the legend shows `MISSING` too. */
  missing: boolean;
}

const hexToRgb = (hex: string) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));

/** The scale's colour `t` of the way along it, 0 to 1, between its stops. */
function scaleAt(t: number): string {
  const at = Math.min(Math.max(t, 0), 1) * (SCALE.length - 1);
  const i = Math.min(Math.floor(at), SCALE.length - 2);
  const [a, b] = [hexToRgb(SCALE[i]), hexToRgb(SCALE[i + 1])];
  const rgb = a.map((x, c) => Math.round(x + (b[c] - x) * (at - i)));
  return `#${rgb.map((x) => x.toString(16).padStart(2, "0")).join("")}`;
}

const NUMBER = new Intl.NumberFormat("en", { maximumSignificantDigits: 3 });

type Coloured = { colours: Array<string>; legend: Legend };

/** Each of `values` on the scale over their min..max, the middle when they're all one value. */
function scaled(
  values: ReadonlyArray<number | null>,
  ends: (min: number, max: number) => { low: string; high: string },
): Coloured {
  const known = values.filter((v) => v !== null);
  const min = Math.min(...known);
  const max = Math.max(...known);
  const colours = values.map((v) =>
    v === null ? MISSING : scaleAt(max > min ? (v - min) / (max - min) : 0.5),
  );
  const shown = known.length > 0 ? ends(min, max) : { low: "–", high: "–" };
  return { colours, legend: { kind: "scale", ...shown, stops: SCALE } };
}

/** Each level in its own colour, in `LEVEL_COLOURS`' order. */
function byLevel(column: Extract<Column, { kind: "label" }>): Coloured {
  const colourOf = (code: number) => LEVEL_COLOURS[code] ?? OTHER;
  const shown = column.levels.slice(0, LEVEL_COLOURS.length);
  const levels = shown.map((label, code) => ({ label, colour: colourOf(code) }));
  if (column.levels.length > shown.length) {
    levels.push({ label: "Other", colour: OTHER });
  }
  return {
    colours: column.codes.map((code) => (code === -1 ? MISSING : colourOf(code))),
    legend: { kind: "levels", levels },
  };
}

/** Each of `ids` along the first principal component of `vectors`, or null without a vector. */
function alongFirstComponent(
  vectors: ReadonlyMap<string, ReadonlyArray<number> | null>,
  ids: ReadonlyArray<string>,
): Array<number | null> {
  const known = ids.flatMap((id) => {
    const v = vectors.get(id);
    return v ? [v] : [];
  });
  const scores = firstComponent(known, seededRng(0));
  let next = 0;
  return ids.map((id) => (vectors.get(id) ? (scores?.[next++] ?? 0) : null));
}

/** `column`'s colours and legend; a vector's by `scores`, each person's first-component score. */
function colouredBy(column: Column, scores: () => Array<number | null>): Coloured {
  switch (column.kind) {
    case "label":
      return byLevel(column);
    case "number":
      return scaled(column.values, (min, max) => ({
        low: NUMBER.format(min),
        high: NUMBER.format(max),
      }));
    case "vector":
      return scaled(scores(), () => ({ low: "low", high: "high" }));
  }
}

/**
 * The colours for `ref`'s column over the people `ids`: a label's levels each in its own colour, a
 * number on a scale over its min..max, and a vector on that scale by its first principal component.
 * Null when `ref` names an input or column the room doesn't have.
 */
export function dataColours(
  inputs: ReadonlyArray<DataInput>,
  ref: ColumnRef,
  ids: ReadonlyArray<string>,
): DataColours | null {
  const input = inputs.find(({ id }) => id === ref.dataset);
  const dataset = input && datasetOf(input.source, ids);
  if (!dataset || !Object.hasOwn(dataset.columns, ref.column)) {
    return null;
  }
  const column = dataset.columns[ref.column];
  const { colours, legend } = colouredBy(column, () =>
    alongFirstComponent(vectorsFor([{ id: ref.dataset, dataset }], [ref], ids), ids),
  );
  return {
    title: column.kind === "vector" ? `${ref.column}, first component` : ref.column,
    fills: new Map(ids.map((id, i) => [id, colours[i] ?? MISSING])),
    legend,
    missing: colours.includes(MISSING),
  };
}

/** The colours the emcee picked for the front, over the people here, or null for none. */
export function frontColours({ config, inputs, participants }: RoomSnapshot): DataColours | null {
  // A room kept from before `frontColour` existed has none at all.
  const ref = config.frontColour ?? null;
  return (
    ref &&
    dataColours(
      inputs,
      ref,
      participants.map(({ id }) => id),
    )
  );
}
