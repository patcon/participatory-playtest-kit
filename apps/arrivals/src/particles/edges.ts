/** The drawing area, in CSS pixels. */
export interface Bounds {
  width: number;
  height: number;
}

/** How far outside the screen an arrival starts and a departure is forgotten. */
export const MARGIN = 40;

/** A point just outside a random edge. */
export function offEdge(bounds: Bounds, rng: () => number): { x: number; y: number } {
  const edge = Math.floor(rng() * 4);
  const along = rng();
  const points = [
    { x: along * bounds.width, y: -MARGIN },
    { x: bounds.width + MARGIN, y: along * bounds.height },
    { x: along * bounds.width, y: bounds.height + MARGIN },
    { x: -MARGIN, y: along * bounds.height },
  ];
  return points[edge] ?? { x: -MARGIN, y: -MARGIN };
}

/** The unit step towards whichever edge is nearest. */
export function towardNearestEdge(
  { x, y }: { x: number; y: number },
  bounds: Bounds,
): { dx: number; dy: number } {
  const options = [
    { distance: x, dx: -1, dy: 0 },
    { distance: bounds.width - x, dx: 1, dy: 0 },
    { distance: y, dx: 0, dy: -1 },
    { distance: bounds.height - y, dx: 0, dy: 1 },
  ];
  return options.reduce((best, option) => (option.distance < best.distance ? option : best));
}
