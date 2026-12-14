import { useRef } from "react";
import type { ParticleItem } from "./particleEvents.ts";
import { useParticleWorld } from "./useParticleWorld.ts";

export interface ParticleFieldProps {
  /** What the particles stand for: each present one has a particle, which pulses as its count goes up. */
  items: ReadonlyArray<ParticleItem>;
  /** What the field shows, for screen readers, such as how many there are and what they are. */
  label: string;
}

/**
 * A particle for each present item, filling what holds it: flying in from an edge as it appears,
 * sending out a ring as it pulses, and off the screen as it goes.
 */
export function ParticleField({ items, label }: ParticleFieldProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useParticleWorld(canvas, items);
  return (
    <canvas
      aria-label={label}
      className="block size-full text-muted-foreground"
      ref={canvas}
      role="img"
    />
  );
}
