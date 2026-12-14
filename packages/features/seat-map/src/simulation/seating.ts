/** A seat in the room's grid. Row 0 is the front of the room. */
export interface Seat {
  row: number;
  col: number;
}

/**
 * Which neighbours a sim picks, best first. `cardinal`: in front, behind, left and right, in a
 * random order. `all`: those and the diagonals, in a random order. `front-right`: in front, then
 * right, then the other two in a random order.
 */
export type Strategy = "cardinal" | "all" | "front-right";
export const STRATEGIES: ReadonlyArray<Strategy> = ["front-right", "cardinal", "all"];

/** Facing the front: in front is the row before, behind the row after, left the column before. */
export type Direction = "front" | "behind" | "left" | "right";
export const DIRECTIONS: ReadonlyArray<Direction> = ["front", "behind", "left", "right"];

const STEPS: Record<Direction, readonly [number, number]> = {
  front: [-1, 0],
  behind: [1, 0],
  left: [0, -1],
  right: [0, 1],
};
const DIAGONALS: ReadonlyArray<readonly [number, number]> = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
];

export interface Grid {
  rows: number;
  cols: number;
}

/** Who sits where: the person mid-grid, and sims in every other seat, front to back, left to right. */
export interface Seating extends Grid {
  person: Seat;
  seatOf: (pid: string) => Seat | undefined;
  pidAt: (seat: Seat) => string | undefined;
  /** The seat one step that way, if it's in the room. */
  toward: (seat: Seat, direction: Direction) => Seat | undefined;
  /** The seats next to `seat` that `strategy` would pick, best first. */
  neighbours: (seat: Seat, strategy: Strategy, random: () => number) => Array<Seat>;
}

function shuffled<T>(items: ReadonlyArray<T>, random: () => number): Array<T> {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Seats `person` mid-grid and `sims` in the other seats, in order, as many as fit. */
export function seating(
  { rows, cols }: Grid,
  person: string,
  sims: ReadonlyArray<string>,
): Seating {
  const personSeat = { row: Math.floor(rows / 2), col: Math.floor(cols / 2) };
  const personIndex = personSeat.row * cols + personSeat.col;
  let next = 0;
  const pids = Array.from({ length: rows * cols }, (_, i) =>
    i === personIndex ? person : sims[next++],
  );
  const indexOf = new Map(pids.flatMap((pid, i) => (pid === undefined ? [] : [[pid, i]])));
  const inRoom = (row: number, col: number) => row >= 0 && row < rows && col >= 0 && col < cols;
  const step = (seat: Seat, [dr, dc]: readonly [number, number]) =>
    inRoom(seat.row + dr, seat.col + dc) ? { row: seat.row + dr, col: seat.col + dc } : undefined;
  const steps = (seat: Seat, offsets: ReadonlyArray<readonly [number, number]>) =>
    offsets.flatMap((offset) => step(seat, offset) ?? []);
  return {
    rows,
    cols,
    person: personSeat,
    seatOf: (pid) => {
      const i = indexOf.get(pid);
      return i === undefined ? undefined : { row: Math.floor(i / cols), col: i % cols };
    },
    pidAt: (seat) => (inRoom(seat.row, seat.col) ? pids[seat.row * cols + seat.col] : undefined),
    toward: (seat, direction) => step(seat, STEPS[direction]),
    neighbours: (seat, strategy, random) => {
      const { front, behind, left, right } = STEPS;
      switch (strategy) {
        case "front-right":
          return [...steps(seat, [front, right]), ...shuffled(steps(seat, [behind, left]), random)];
        case "cardinal":
          return shuffled(steps(seat, [front, behind, left, right]), random);
        case "all":
          return shuffled(steps(seat, [front, behind, left, right, ...DIAGONALS]), random);
      }
    },
  };
}
