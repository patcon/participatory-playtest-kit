import { useState } from "react";

/**
 * A brief white flash over the screen as each capture is taken, dimmer and slower with reduced
 * motion. `captures` is how many have been while connected to the room, null while not: one taken
 * before this screen connected, or while it was away, doesn't flash.
 */
export function Flash({ captures }: { captures: number | null }) {
  // The last count, to tell a new capture from it, set while rendering as React's docs keep
  // information from previous renders.
  const [seen, setSeen] = useState(captures);
  const [flashes, setFlashes] = useState(0);
  if (captures !== seen) {
    setSeen(captures);
    if (captures !== null && seen !== null && captures > seen) {
      setFlashes(flashes + 1);
    }
  }
  return flashes === 0 ? null : (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 z-10 animate-flash bg-white opacity-0 motion-reduce:animate-flash-soft"
      data-testid="flash"
      key={flashes}
    />
  );
}
