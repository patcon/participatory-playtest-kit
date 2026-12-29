import { seededRng } from "@workspace/simulator";

/**
 * The shape of an audience. `grid`: straight rows and columns, as in a theatre. `staggered`: every other
 * row half a chair along, so people see between those in front. `loose`: chairs set out by hand in an
 * informal room, in rough rows of different lengths, at uneven gaps, a little skewed.
 */
export const LAYOUTS = ["grid", "staggered", "loose"] as const;
export type Layout = (typeof LAYOUTS)[number];

export interface RoomPlan {
  layout: Layout;
  rows: number;
  /** Chairs to a row; about that many, in a loose room. */
  cols: number;
  /** The share of chairs no one sits in. */
  empty: number;
  /** Which of the rooms like this: where its empty chairs are, and how a loose one's chairs lie. */
  seed: number;
}

/** Rooms to choose from. */
export const ROOMS = {
  theatre: { label: "Theatre, 6 rows of 8", layout: "grid", rows: 6, cols: 8 },
  staggered: { label: "Staggered theatre, 6 rows of 8", layout: "staggered", rows: 6, cols: 8 },
  loose: { label: "Informal room, 5 loose rows", layout: "loose", rows: 5, cols: 7 },
} as const satisfies Record<string, Pick<RoomPlan, "layout" | "rows" | "cols"> & { label: string }>;
export type RoomName = keyof typeof ROOMS;

/** A chair, and where it stands in the room, in chairs' widths: `x` to the right and `y` to the back, as seen facing the front. */
export interface Chair {
  /** 0 is the front of the room. */
  row: number;
  /** From the left. */
  col: number;
  x: number;
  y: number;
}

/** Between -1 and 1. */
const eitherWay = (random: () => number) => random() * 2 - 1;

/** A row set out by hand: up to two chairs short or one over, spread or squeezed, off centre, and at a slant. */
function looseRow(row: number, cols: number, random: () => number): Array<Chair> {
  const count = Math.max(1, cols - 2 + Math.floor(random() * 4));
  const gap = 1 + random() * 0.4;
  const slant = eitherWay(random) * 0.2;
  const middle = (cols - 1) * 0.6 + eitherWay(random) * 0.5;
  return Array.from({ length: count }, (_, col) => {
    const along = col - (count - 1) / 2;
    return {
      row,
      col,
      x: middle + along * gap + eitherWay(random) * 0.15,
      y: row * 1.1 + (along / count) * 2 * slant + eitherWay(random) * 0.15,
    };
  });
}

/** The room's chairs, front to back, each row left to right. */
function setOut({ layout, rows, cols }: RoomPlan, random: () => number): Array<Chair> {
  return Array.from({ length: rows }, (_, row) =>
    layout === "loose"
      ? looseRow(row, cols, random)
      : Array.from({ length: cols }, (_each, col) => ({
          row,
          col,
          x: col + (layout === "staggered" && row % 2 === 1 ? 0.5 : 0),
          y: row,
        })),
  ).flat();
}

/** A room's chairs: which are taken, and which of those is the person's, mid-room. */
export interface Chairs {
  all: ReadonlyArray<Chair>;
  taken: ReadonlyArray<Chair>;
  person: Chair;
}

/** Sets out the room `plan` says, the same each time, and leaves its share of the chairs empty, never the person's. */
export function chairsOf(plan: RoomPlan): Chairs {
  const random = seededRng(plan.seed);
  const all = setOut(plan, random);
  const middleRow = all.filter(({ row }) => row === Math.floor(plan.rows / 2));
  const person = middleRow[Math.floor(middleRow.length / 2)];
  const others = all.filter((chair) => chair !== person);
  const empty = new Set(shuffled(others, random).slice(0, Math.round(all.length * plan.empty)));
  return { all, taken: all.filter((chair) => !empty.has(chair)), person };
}

export function shuffled<T>(items: ReadonlyArray<T>, random: () => number): Array<T> {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
