import type { Link } from "@workspace/seat-map/feature";
import type { Corners } from "@workspace/seat-map/spread";
import { placesOf } from "@workspace/seat-map/spread";

export const ROWS = 5;
export const COLS = 6;

/** Row 0 is at the front of the room, and column 0 on the left, facing the front. */
const idOf = (row: number, col: number) => `${row}-${col}`;

/** The viewer's own seat: the back row, just right of the middle. */
export const ME = idOf(ROWS - 1, 3);

/** The same numbers every time, from 0 to 1. */
export function seeded(seed: number) {
  let at = seed;
  return () => {
    at = (at * 16_807) % 2_147_483_647;
    return at / 2_147_483_647;
  };
}

interface Person {
  id: string;
  code: string;
  /** Whose codes they enter, as the emcee asks: the person in front of them, then the one beside them. */
  picks: Array<string>;
}

const random = seeded(2027);

export const PEOPLE: Array<Person> = Array.from({ length: ROWS }, (_, row) =>
  Array.from({ length: COLS }, (_each, col) => ({
    id: idOf(row, col),
    code: String(1000 + Math.floor(random() * 9000)),
    picks: [...(row > 0 ? [idOf(row - 1, col)] : []), ...(col > 0 ? [idOf(row, col - 1)] : [])],
  })),
).flat();

export const codeOf = new Map(PEOPLE.map(({ id, code }) => [id, code]));

const everyLink = PEOPLE.flatMap(({ id, picks }) => picks.map((pick): Link => [pick, id]));

export const CORNERS: Corners = [
  idOf(0, 0),
  idOf(0, COLS - 1),
  idOf(ROWS - 1, COLS - 1),
  idOf(ROWS - 1, 0),
];

/** Where the app's own map puts each of them once all are linked, which is also where they sit in the room. */
export const PLACES = placesOf(everyLink, CORNERS);
