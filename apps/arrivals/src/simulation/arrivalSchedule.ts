/** How simulated arrivals spread over the window. */
export type ArrivalShape = "bell" | "rush" | "spread";

export const ARRIVAL_SHAPES: ReadonlyArray<ArrivalShape> = ["bell", "rush", "spread"];

export const SHAPE_LABELS: Record<ArrivalShape, string> = {
  bell: "Bell: a trickle, a crowd, then stragglers",
  rush: "Rush: most at the start, then a long tail",
  spread: "Spread: at random through the window",
};

/**
 * Where in the window (0 to 1) one sim arrives, drawn from its own `random` (a sim's seeded one, or
 * `Math.random`). Each sim draws on its own, so a crowd takes the shape only as a whole.
 */
export const arrivalFraction: Record<ArrivalShape, (random: () => number) => number> = {
  // The mean of three uniforms is close to a normal curve, but never leaves [0, 1).
  bell: (random) => (random() + random() + random()) / 3,
  rush: (random) => random() ** 2.5,
  spread: (random) => random(),
};
