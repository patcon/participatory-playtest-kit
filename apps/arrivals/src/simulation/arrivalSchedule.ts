export type ArrivalShape = "bell" | "rush" | "spread";

export const ARRIVAL_SHAPES: ReadonlyArray<ArrivalShape> = ["bell", "rush", "spread"];

export const SHAPE_LABELS: Record<ArrivalShape, { name: string; description: string }> = {
  bell: { description: "a trickle, a crowd, then stragglers", name: "Bell" },
  rush: { description: "most at the start, then a long tail", name: "Rush" },
  spread: { description: "at random through the window", name: "Spread" },
};

const roughlyNormal = (random: () => number) => (random() + random() + random()) / 3;

export const arrivalFraction: Record<ArrivalShape, (random: () => number) => number> = {
  bell: (random) => roughlyNormal(random),
  rush: (random) => random() ** 2.5,
  spread: (random) => random(),
};
